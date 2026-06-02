import asyncio
import struct
import csv
import os
import time
from datetime import datetime
from bleak import BleakClient, BleakError, BleakGATTCharacteristic

WATCH_ADDRESS = os.getenv("WATCH_ADDRESS", "C21E6D97-9F41-D729-07A2-48CE2FEA136A")

UUID_HR_MEASUREMENT   = "00002a37-0000-1000-8000-00805f9b34fb"  # Standard Heart Rate Measurement
UUID_BP_MEASUREMENT   = "00002a35-0000-1000-8000-00805f9b34fb"  # Standard Blood Pressure Measurement (if present)
UUID_BATTERY_LEVEL    = "00002a19-0000-1000-8000-00805f9b34fb"  # Battery Service
UUID_DATA_NOTIFY      = "0000ae02-0000-1000-8000-00805f9b34fb"  # Live Data Stream (Moyoung)
UUID_DATA_WRITE       = "0000ae01-0000-1000-8000-00805f9b34fb"  # Command Channel
UUID_TENCENT_HEALTH   = "0000fee3-0000-1000-8000-00805f9b34fb"  # Tencent Health Data
UUID_SWIRL_DATA       = "0000fee1-0000-1000-8000-00805f9b34fb"  # Swirl Networks data


DATA_DIR = os.path.join(os.path.dirname(__file__), 'watch_data')

class WatchLogger:
    def __init__(self):
        self.ensure_directories()
        
    def ensure_directories(self):
        if not os.path.exists(DATA_DIR):
            os.makedirs(DATA_DIR)
            print(f"Created data directory: {DATA_DIR}")

    def write_csv(self, filename, row_data):
        """Append a row to a CSV file, creating it with proper headers if needed.

        NOTE: This logger is intentionally focused only on:
        - heart_rate.csv
        - blood_pressure.csv
        - stress.csv
        - battery.csv
        - live_events.csv (debug/raw)
        Other metrics (steps, SpO2, workouts, etc.) are not persisted
        anymore to keep the system focused and simple.
        """
        filepath = os.path.join(DATA_DIR, filename)
        file_exists = os.path.isfile(filepath)
        
        with open(filepath, mode='a', newline='') as f:
            writer = csv.writer(f)
            # Create headers if new file
            if not file_exists:
                if filename == "heart_rate.csv":
                    writer.writerow(["Timestamp", "Date", "Time", "BPM"])
                elif filename == "blood_pressure.csv":
                    writer.writerow(["Timestamp", "Date", "Time", "Systolic", "Diastolic"])
                elif filename == "stress.csv":
                    writer.writerow(["Timestamp", "Date", "Time", "StressLevel"])
                elif filename == "live_events.csv":
                    writer.writerow(["Timestamp", "Date", "Time", "Raw_Hex", "Interpretation"])
                elif filename == "battery.csv":
                    writer.writerow(["Timestamp", "Date", "Time", "Level_Percent"])
            
            # Write data
            writer.writerow(row_data)
            print(f"Saved to {filename}: {row_data}")

logger = WatchLogger()

def get_time_components():
    now = datetime.now()
    return now.strftime("%Y-%m-%d %H:%M:%S"), now.strftime("%Y-%m-%d"), now.strftime("%H:%M:%S")



def hr_handler(sender, data):
    """
    Decodes Heart Rate and saves to heart_rate.csv
    """
    ts, date_str, time_str = get_time_components()
    
    # Standard BLE HR format
    flag = data[0]
    is_uint16 = flag & 0x01
    
    if is_uint16:
        bpm = struct.unpack("<H", data[1:3])[0]
    else:
        bpm = data[1]
    
    # Filter out zero/error readings
    if bpm > 0:
        print(f"[HEART RATE] BPM: {bpm} | Hex: {data.hex()}")
        logger.write_csv("heart_rate.csv", [ts, date_str, time_str, bpm])

def battery_handler(sender, data):
    """
    Decodes Battery level (single byte)
    """
    ts, date_str, time_str = get_time_components()
    hex_str = data.hex()
    
    try:
        if len(data) >= 1:
            battery_level = data[0]
            if 0 <= battery_level <= 100:
                print(f"[BATTERY] Level: {battery_level}% | Hex: {hex_str}")
                logger.write_csv("battery.csv", [ts, date_str, time_str, battery_level])
    except Exception as e:
        print(f"[BATTERY ERROR] Could not decode: {hex_str} - {e}")

def blood_pressure_handler(sender, data):
    """
    Decodes Blood Pressure data from a standard Blood Pressure Measurement
    characteristic (0x2A35) if the watch exposes it.
    """
    ts, date_str, time_str = get_time_components()
    hex_str = data.hex()
    
    try:
        if len(data) >= 2:
            systolic = data[0]
            diastolic = data[1]
            if 60 <= systolic <= 220 and 30 <= diastolic <= 140 and systolic > diastolic:
                print(f"[BLOOD PRESSURE] {systolic}/{diastolic} mmHg | Hex: {hex_str}")
                logger.write_csv("blood_pressure.csv", [ts, date_str, time_str, systolic, diastolic])
            else:
                print(f"[BLOOD PRESSURE RAW] Possible BP payload (noisy/unusual): {systolic}/{diastolic} | Hex: {hex_str}")
                logger.write_csv("live_events.csv", [ts, date_str, time_str, data.hex(), f"BP_Raw:{systolic}/{diastolic}"])
    except Exception as e:
        print(f"[BLOOD PRESSURE ERROR] Could not decode: {hex_str} - {e}")

def stress_handler(sender, data):
    """
    Decodes Stress level data
    """
    ts, date_str, time_str = get_time_components()
    hex_str = data.hex()
    
    try:
        if len(data) >= 1:
            stress = data[0]
            if 0 <= stress <= 100:
                print(f"[STRESS] Level: {stress} | Hex: {hex_str}")
                logger.write_csv("stress.csv", [ts, date_str, time_str, stress])
    except Exception as e:
        print(f"[STRESS ERROR] Could not decode: {hex_str} - {e}")

def proprietary_handler(sender, data):
    """
    Generic handler for unidentified proprietary data (fee3 from Tencent service).
    Decodes the feea20 wrapper and extracts payload.
    """
    ts, date_str, time_str = get_time_components()
    hex_str = data.hex()
    
    print(f"[RAW DATA] UUID: {sender.uuid} | Hex: {hex_str} | Length: {len(data)} bytes")
    
    try:
        if len(data) >= 3 and data[0] == 0xfe and data[1] == 0xea and data[2] == 0x20:
            if len(data) > 3:
                cmd_byte = data[3]
                payload = data[4:] if len(data) > 4 else b''

                print(f"  -> Tencent Protocol: Command=0x{cmd_byte:02x}, Payload: {payload.hex()}")

                if cmd_byte == 0x05:
                    logger.write_csv("live_events.csv", [ts, date_str, time_str, data.hex(), "STEPS"])

                elif cmd_byte == 0x08:
                    print(f"  -> Health Data Packet: {payload.hex()}")

                    if len(payload) >= 4:

                        diastolic = payload[3]
                        cand_a = payload[0]
                        cand_b = payload[2]

                        systolic = None
                        source = None

                        if 60 <= cand_b <= 220 and cand_b > diastolic:
                            systolic = cand_b
                            source = "b2"
                        elif 60 <= cand_a <= 220 and cand_a > diastolic:
                            systolic = cand_a
                            source = "b0"

                        if systolic is not None and 40 <= diastolic <= 140:
                            print(f"  -> BLOOD PRESSURE (heuristic {source}): {systolic}/{diastolic} mmHg")
                            logger.write_csv("blood_pressure.csv", [ts, date_str, time_str, systolic, diastolic])
                            logger.write_csv("live_events.csv", [ts, date_str, time_str, data.hex(), f"BP:{systolic}/{diastolic}({source})"])
                        else:
                            logger.write_csv("live_events.csv", [ts, date_str, time_str, data.hex(), f"BP_Candidate:{cand_a}/{diastolic}(a),{cand_b}/{diastolic}(b)"])

                        stress = payload[3]
                        if 0 <= stress <= 100:
                            print(f"  -> STRESS: {stress}")
                            logger.write_csv("stress.csv", [ts, date_str, time_str, stress])
                            logger.write_csv("live_events.csv", [ts, date_str, time_str, data.hex(), f"STRESS:{stress}"])

                # 0x06: Stress level only (1 byte)
                elif cmd_byte == 0x06:
                    if len(payload) >= 1:
                        stress = payload[0]
                        if 0 <= stress <= 100:
                            print(f"  -> STRESS: {stress}")
                            logger.write_csv("stress.csv", [ts, date_str, time_str, stress])

                # 0x07 and 0x04 packets (SpO2 / workouts) are ignored for now

                else:
                    print(f"  -> Unknown Command: 0x{cmd_byte:02x}")
                    logger.write_csv("live_events.csv", [ts, date_str, time_str, data.hex(), f"UnknownCmd:0x{cmd_byte:02x}"])

        else:
            # Data doesn't start with feea20, log as raw for offline analysis
            print(f"  -> Non-Tencent format, first 3 bytes: {data[:3].hex()}")
            logger.write_csv("live_events.csv", [ts, date_str, time_str, data.hex(), "NonTencent"])

    except Exception as e:
        print(f"  -> Error decoding: {e}")
        logger.write_csv("live_events.csv", [ts, date_str, time_str, data.hex(), f"DecodeError:{e}"])

async def send_time_sync(client):
    try:
        cmd = b'\x31'
        t_now = int(time.time())
        t_bytes = struct.pack('<I', t_now)
        suffix = b'\x08'
        packet = cmd + t_bytes + suffix
        
        print(f"\n[SYNC] Sending Time Sync (Wake up command): {packet.hex()}")
        
        # Find writable characteristic
        write_char = None
        for service in client.services:
            for characteristic in service.characteristics:
                if characteristic.uuid == UUID_DATA_WRITE or "write" in characteristic.properties:
                    write_char = characteristic
                    break
            if write_char:
                break
        
        if write_char:
            await client.write_gatt_char(write_char, packet)
            await asyncio.sleep(1)
        else:
            print("[SYNC] Could not find writable characteristic")
            return

        # Request historical data for each type
        print("\n[HISTORY] Requesting historical data from watch...")
        commands = [
            (b'\x41', "Heart Rate History"),
            (b'\x42', "Steps History"),
            (b'\x43', "Workout History"),
            (b'\x44', "Blood Pressure History"),
            (b'\x45', "Blood Oxygen History"),
            (b'\x46', "Stress History"),
            (b'\x01', "General History Request"),
            (b'\x02', "All Data Dump"),
            # Try some multi-byte commands
            (b'\xb0', "Get All Data"),
            (b'\x00', "Reset/Sync"),
        ]
        
        for cmd_byte, description in commands:
            try:
                await client.write_gatt_char(write_char, cmd_byte)
                print(f"[HISTORY] Sent {description}: {cmd_byte.hex()}")
                await asyncio.sleep(0.5)
            except Exception as e:
                print(f"[HISTORY] Error sending {description}: {e}")
        
        print("[HISTORY] Waiting for historical data responses...")
        await asyncio.sleep(3)  # Give device time to respond
                
    except Exception as e:
        print(f"[ERROR] Could not sync time or request history: {e}")

# ================= MAIN LOOP =================

async def discover_and_subscribe(client):
    """
    Discovers all available GATT services and characteristics.
    Subscribes to all notify characteristics.
    """
    print("[DISCOVERY] Scanning for available services and characteristics...")
    
    for service in client.services:
        print(f"\n[SERVICE] {service.uuid} ({service.description})")
        
        for characteristic in service.characteristics:
            props = characteristic.properties
            is_notify = "notify" in props
            is_readable = "read" in props
            is_writable = "write" in props
            
            print(f"  [CHAR] {characteristic.uuid}")
            print(f"    Properties: {props}")
            
            # Subscribe to notify characteristics
            if is_notify:
                try:
                    # Map known UUIDs to specific handlers first
                    if characteristic.uuid == UUID_HR_MEASUREMENT:
                        print(f"    -> Subscribing to Heart Rate")
                        await client.start_notify(characteristic, hr_handler)
                    elif characteristic.uuid == UUID_BP_MEASUREMENT:
                        print(f"    -> Subscribing to Blood Pressure (0x2A35)")
                        await client.start_notify(characteristic, blood_pressure_handler)
                    elif characteristic.uuid == UUID_BATTERY_LEVEL:
                        print(f"    -> Subscribing to Battery Level")
                        await client.start_notify(characteristic, battery_handler)
                    elif characteristic.uuid == UUID_DATA_NOTIFY:
                        print(f"    -> Subscribing to Proprietary Data (ae02)")
                        await client.start_notify(characteristic, proprietary_handler)
                    elif characteristic.uuid == UUID_TENCENT_HEALTH:
                        print(f"    -> Subscribing to Tencent Health Data (fee3)")
                        await client.start_notify(characteristic, proprietary_handler)
                    elif characteristic.uuid == UUID_SWIRL_DATA:
                        print(f"    -> Subscribing to Swirl Data (fee1)")
                        await client.start_notify(characteristic, proprietary_handler)
                    else:
                        # Subscribe to unknown notify characteristics with generic handler
                        print(f"    -> Subscribing to Unknown Notify (generic handler)")
                        await client.start_notify(characteristic, proprietary_handler)
                except Exception as e:
                    print(f"    -> Error subscribing: {e}")

async def main_loop():
    print("------------------------------------------------")
    print(f"Starting Infinite Logger for {WATCH_ADDRESS}")
    print(f"Data will be saved to folder: ./{DATA_DIR}/")
    print("Press CTRL+C to stop safely.")
    print("------------------------------------------------")

    while True:
        try:
            async with BleakClient(WATCH_ADDRESS) as client:
                print(f"Connected to Watch!")
                
                # Discover and subscribe to all characteristics
                await discover_and_subscribe(client)
                
                # Sync time and request historical data
                await send_time_sync(client)
                
                print("\nListening for data... (Infinite Mode)")
                
                # Stay connected and listen
                while client.is_connected:
                    await asyncio.sleep(5)
                    
        except BleakError as e:
            print(f"Connection lost or failed: {e}")
            print("Retrying in 5 seconds...")
            await asyncio.sleep(5)
        except KeyboardInterrupt:
            print("\nStopping Logger...")
            break
        except Exception as e:
            print(f"Unexpected error: {e}")
            await asyncio.sleep(5)

if __name__ == "__main__":
    try:
        asyncio.run(main_loop())
    except KeyboardInterrupt:
        print("Stopped by User.")