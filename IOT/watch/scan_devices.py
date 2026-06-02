import asyncio
from bleak import BleakScanner

async def run():
    print("Scanning for devices... (5 seconds)")
    devices = await BleakScanner.discover()
    
    print("\nFound Devices:")
    for d in devices:
        if d.name and d.name != "Unknown":
            print(f"Name: {d.name}, Address/UUID: {d.address}")

if __name__ == "__main__":
    asyncio.run(run())