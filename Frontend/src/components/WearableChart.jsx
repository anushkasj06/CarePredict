import React from 'react'

const WearableChart = ({ title, data, color = '#3B82F6' }) => {
  // Find min and max values for scaling
  const values = data.map(d => d.value || d.hours || d.steps)
  const maxValue = Math.max(...values)
  const minValue = Math.min(...values)
  const range = maxValue - minValue

  return (
    <div className='w-full h-64 flex flex-col'>
      <div className='flex-1 flex items-end justify-between gap-2'>
        {data.map((item, index) => {
          const height = ((item.value || item.hours || item.steps) - minValue) / range * 100
          const label = item.time || item.day || item.time

          return (
            <div key={index} className='flex-1 flex flex-col items-center gap-2'>
              <div className='w-full flex justify-center'>
                <div
                  className='rounded-t-lg transition-all duration-300 hover:opacity-80 cursor-pointer'
                  style={{
                    backgroundColor: color,
                    height: `${Math.max(5, height)}%`,
                    minHeight: '5px',
                    width: '100%',
                    maxWidth: '40px',
                  }}
                  title={`${label}: ${item.value || item.hours || item.steps}`}
                />
              </div>
              <span className='text-xs font-semibold text-gray-700 text-center mt-2'>{label}</span>
              <span className='text-xs text-gray-500'>{item.value || item.hours || item.steps}</span>
            </div>
          )
        })}
      </div>
      <div className='mt-4 flex justify-between text-xs text-gray-500 px-2'>
        <span>Min: {minValue.toFixed(1)}</span>
        <span>Max: {maxValue.toFixed(1)}</span>
      </div>
    </div>
  )
}

export default WearableChart
