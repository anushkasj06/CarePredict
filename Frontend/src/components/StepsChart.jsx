import React from 'react'

const StepsChart = ({ data }) => {
  const maxSteps = Math.max(...data.map(d => d.steps))
  const totalSteps = data.reduce((a, b) => a + b.steps, 0)
  const avgSteps = Math.round(totalSteps / data.length)

  return (
    <div className='w-full h-64 flex flex-col'>
      {/* Bar Chart */}
      <div className='flex-1 flex items-end justify-between gap-3 px-2'>
        {data.map((item, index) => {
          const height = (item.steps / maxSteps) * 100
          const isWeekend = index === 5 || index === 6
          
          return (
            <div key={index} className='flex-1 flex flex-col items-center gap-2'>
              <div className='w-full flex justify-center'>
                <div
                  className={`rounded-t-lg transition-all duration-300 hover:opacity-80 cursor-pointer ${
                    isWeekend ? 'bg-green-400' : 'bg-green-600'
                  }`}
                  style={{
                    height: `${Math.max(5, height)}%`,
                    minHeight: '5px',
                    width: '100%',
                  }}
                  title={`${item.day}: ${item.steps} steps`}
                />
              </div>
              <span className='text-xs font-semibold text-gray-700'>{item.day}</span>
              <span className='text-xs text-gray-500 text-center'>{(item.steps / 1000).toFixed(1)}k</span>
            </div>
          )
        })}
      </div>

      {/* Stats */}
      <div className='mt-6 grid grid-cols-3 gap-4 text-center bg-gray-50 p-4 rounded-lg'>
        <div>
          <p className='text-xs text-gray-600'>Total Steps</p>
          <p className='font-bold text-green-600 text-lg'>{(totalSteps / 1000).toFixed(0)}k</p>
        </div>
        <div>
          <p className='text-xs text-gray-600'>Average</p>
          <p className='font-bold text-green-600 text-lg'>{(avgSteps / 1000).toFixed(1)}k</p>
        </div>
        <div>
          <p className='text-xs text-gray-600'>Peak Day</p>
          <p className='font-bold text-green-600 text-lg'>
            {data.reduce((max, item) => item.steps > max.steps ? item : max).day}
          </p>
        </div>
      </div>
    </div>
  )
}

export default StepsChart
