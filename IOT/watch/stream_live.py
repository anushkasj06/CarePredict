import asyncio
import struct
from bleak import BleakClient, BleakError

# YOUR WATCH ADDRESS
WATCH_ADDRESS = "C21E6D97-9F41-D729-07A2-48CE2FEA136A"

# UUIDs found in your scan
HR_UUID = "00002a37-0000-1000-8000-00805f9b34fb"  # Standard Heart Rate
DATA_UUID = "0000ae02-0000-1000-8000-00805f9b34fb" # Moyoung Data Stream

def hr_handler(sender, data):
    """
    Decodes Standard Bluetooth Heart Rate.
    Format: Flags (1 byte) + BPM (1 byte usually)
    """
    # The first byte is flags. The second byte is usually the Heart Rate (uint8)
    # If the first bit of flags is 1, the HR format is uint16 (2 bytes), otherwise uint8
    flag = data[0]
    is_uint16 = flag & 0x01
    
    if is_uint16:
        bpm = struct.unpack("<H", data[1:3])[0]
    else:
        bpm = data[1]
        
    print(f"[♥ Heart Rate]: {bpm} BPM")

def data_handler(sender, data):
    """
    Prints raw hex from the proprietary channel.
    This is where steps, button clicks, or connection events usually appear.
    """
    print(f"[Proprietary Data]: {data.hex()}")

async def run(address):
    print(f"Connecting to {address}...")
    
    try:
        async with BleakClient(address) as client:
            print(f"Connected: {client.is_connected}")
            
            # 1. Subscribe to Heart Rate
            try:
                await client.start_notify(HR_UUID, hr_handler)
                print("Listening for Heart Rate... (Start a measurement on your watch now)")
            except Exception as e:
                print(f"Could not subscribe to HR: {e}")

            # 2. Subscribe to Moyoung Data Channel
            try:
                await client.start_notify(DATA_UUID, data_handler)
                print("Listening for General Data (Steps/Events)...")
            except Exception as e:
                print(f"Could not subscribe to Data channel: {e}")

            # Keep the script running for 20 seconds to gather data
            await asyncio.sleep(20)
            
            # Cleanup
            await client.stop_notify(HR_UUID)
            await client.stop_notify(DATA_UUID)
            print("Done.")

    except BleakError as e:
        print(f"Connection failed: {e}")

if __name__ == "__main__":
    asyncio.run(run(WATCH_ADDRESS))