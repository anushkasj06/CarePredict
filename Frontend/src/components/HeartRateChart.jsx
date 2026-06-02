import React from 'react'

const HeartRateChart = ({ data }) => {
  const maxValue = Math.max(...data.map(d => d.value))
  const minValue = Math.min(...data.map(d => d.value))

  // Create SVG line chart
  const points = data.map((item, index) => {
    const x = (index / (data.length - 1)) * 100
    const y = 100 - ((item.value - minValue) / (maxValue - minValue)) * 80 - 10
    return { x, y, value: item.value }
  })

  const pathD = points.map((point, index) => {
    return `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
  }).join(' ')

  return (
    <div className='w-full h-64'>
      <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" className='overflow-visible'>
        {/* Grid lines */}
        {[0, 25, 50, 75, 100].map((y) => (
          <line key={`grid-${y}`} x1="0" y1={y} x2="100" y2={y} stroke="#f0f0f0" strokeWidth="0.5" />
        ))}

        {/* Area under curve */}
        <defs>
          <linearGradient id="gradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#EF4444" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#FCA5A5" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d={`${pathD} L 100 100 L 0 100 Z`}
          fill="url(#gradient)"
        />

        {/* Line */}
        <path
          d={pathD}
          stroke="#EF4444"
          strokeWidth="1.5"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />

        {/* Data points */}
        {points.map((point, index) => (
          <circle
            key={`point-${index}`}
            cx={point.x}
            cy={point.y}
            r="1.5"
            fill="#DC2626"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      {/* Labels */}
      <div className='grid grid-cols-6 gap-0 mt-4 text-xs text-gray-600'>
        {data.map((item, index) => (
          <div key={index} className='text-center'>
            <p className='font-semibold'>{item.value}</p>
            <p className='text-gray-400 text-xs'>{item.time}</p>
          </div>
        ))}
      </div>

      {/* Stats */}
      <div className='mt-4 grid grid-cols-3 gap-4 text-center'>
        <div>
          <p className='text-xs text-gray-500'>Min</p>
          <p className='font-bold text-red-600'>{minValue} bpm</p>
        </div>
        <div>
          <p className='text-xs text-gray-500'>Avg</p>
          <p className='font-bold text-red-600'>{Math.round(data.reduce((a, b) => a + b.value, 0) / data.length)} bpm</p>
        </div>
        <div>
          <p className='text-xs text-gray-500'>Max</p>
          <p className='font-bold text-red-600'>{maxValue} bpm</p>
        </div>
      </div>
    </div>
  )
}

export default HeartRateChart
