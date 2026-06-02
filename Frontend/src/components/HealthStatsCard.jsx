import React from 'react'

const HealthStatsCard = ({ label, value, icon, color, change }) => {
  return (
    <div className={`bg-gradient-to-br ${color} rounded-lg shadow-lg p-6 text-white hover:shadow-xl cursor-pointer transform hover:scale-105 transition-all duration-300`}>
      <div className='flex justify-between items-start mb-4'>
        <div>
          <p className='text-sm font-semibold text-white text-opacity-80'>{label}</p>
          <p className='text-3xl font-bold mt-2'>{value}</p>
        </div>
        <span className='text-4xl opacity-70'>{icon}</span>
      </div>
      <div>
        <p className='text-xs text-white text-opacity-70'>{change}</p>
      </div>
      <div className='mt-4 w-full bg-white bg-opacity-20 h-1 rounded-full overflow-hidden'>
        <div className='bg-white h-full rounded-full' style={{ width: '65%' }}></div>
      </div>
    </div>
  )
}

export default HealthStatsCard
