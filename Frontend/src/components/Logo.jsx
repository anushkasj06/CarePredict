import { memo } from 'react'

const Logo = memo(({ className = '', size = 'md' }) => {
  const sizeStyles = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-3xl',
    xl: 'text-4xl',
  }

  return (
    <div className={`flex items-center gap-2 select-none ${className}`}>
      {/* Icon */}
      <div className="relative flex items-center justify-center">
        <div className={`${size === 'sm' ? 'w-7 h-7' : size === 'lg' || size === 'xl' ? 'w-11 h-11' : 'w-9 h-9'} 
                        rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 
                        flex items-center justify-center shadow-md shadow-blue-200/50`}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={`${size === 'sm' ? 'w-4 h-4' : size === 'lg' || size === 'xl' ? 'w-6 h-6' : 'w-5 h-5'} text-white`}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 2L12 22" />
            <path d="M7 7L17 7" />
            <path d="M4.5 12H19.5" />
            <rect x="3" y="4" width="18" height="16" rx="3" stroke="currentColor" fill="none" />
          </svg>
        </div>
        <div className={`absolute ${size === 'sm' ? '-top-0.5 -right-0.5 w-2 h-2' : '-top-0.5 -right-0.5 w-2.5 h-2.5'} 
                        bg-green-400 rounded-full border-2 border-white`} />
      </div>
      
      {/* Text */}
      <div className="flex items-baseline">
        <span className={`${sizeStyles[size]} font-extrabold tracking-tight`}>
          <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            Care
          </span>
          <span className="bg-gradient-to-r from-indigo-600 to-blue-500 bg-clip-text text-transparent">
            Matrix
          </span>
        </span>
      </div>
    </div>
  )
})

Logo.displayName = 'Logo'

export default Logo
