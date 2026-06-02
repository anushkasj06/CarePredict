import asyncio
from bleak import BleakClient, BleakError

# REPLACE THIS with the address you found in Step 1
WATCH_ADDRESS = "C21E6D97-9F41-D729-07A2-48CE2FEA136A" 

async def run(address):
    print(f"Connecting to {address}...")
    
    try:
        async with BleakClient(address) as client:
            print(f"Connected: {client.is_connected}")
            
            # Get list of all services (groups of data)
            services = client.services
            
            for service in services:
                print(f"\n------------------------------------------------")
                print(f"Service: {service.uuid} ({service.description})")
                
                for char in service.characteristics:
                    print(f"  \u2514\u2500 Characteristic: {char.uuid} ({char.description})")
                    print(f"     Properties: {', '.join(char.properties)}")
                    
                    # If the characteristic is readable, try to fetch the data
                    if "read" in char.properties:
                        try:
                            value = await client.read_gatt_char(char.uuid)
                            
                            # Attempt to decode as text, otherwise show raw bytes
                            try:
                                decoded_val = value.decode('utf-8')
                                print(f"     [DATA (Text)]: {decoded_val}")
                            except:
                                # Data is likely a number or hex code (e.g., heart rate)
                                print(f"     [DATA (Raw)]: {value} | Hex: {value.hex()}")
                                
                        except Exception as e:
                            print(f"     [Error reading]: {e}")
                    else:
                        print(f"     [Not Readable] (Likely requires subscription)")

    except BleakError as e:
        print(f"Could not connect: {e}")

if __name__ == "__main__":
    asyncio.run(run(WATCH_ADDRESS))