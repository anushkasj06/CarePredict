import React, { useContext, useState } from 'react'
import { AdminContext } from '../context/AdminContext'
import axios from 'axios'
import { toast } from 'react-toastify'
import { DoctorContext } from '../context/DoctorContext'

const Login = () => {

  const [state, setState] = useState('Admin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [walletAddress, setWalletAddress] = useState('')
  const [walletOptions, setWalletOptions] = useState([])
  const { setAdminToken, backendUrl } = useContext(AdminContext)
  const { setDToken } = useContext(DoctorContext)

  const onSubmitHandler = async (event) => {
    event.preventDefault()
    try {
      if (state === 'Admin') {
        const { data } = await axios.post(backendUrl + '/api/admin/login', { email, password })
        if (data.success) {
          localStorage.setItem('atoken', data.token)
          setAdminToken(data.token)
          toast.success('Admin Login successful')
        } else {
          toast.error(data.message)
        }
      } else {
        // For clinics/doctors, enforce that the current MetaMask account matches the selected wallet
        if (window.ethereum) {
          const accounts = await window.ethereum.request({ method: 'eth_accounts' })

          if (!accounts || accounts.length === 0) {
            toast.error('No wallet connected. Please open MetaMask and connect your wallet.')
            return
          }

          const currentWallet = accounts[0]?.toLowerCase()
          const selectedWallet = walletAddress?.toLowerCase()

          if (!selectedWallet || currentWallet !== selectedWallet) {
            toast.error(
              selectedWallet
                ? `Wallet mismatch. Please switch MetaMask to ${selectedWallet.substring(0, 6)}...${selectedWallet.substring(38)} and try again.`
                : 'Please select a wallet account before continuing.'
            )
            return
          }
        }

        const { data } = await axios.post(backendUrl + '/api/doctor/login', { email, password, walletAddress })
        if (data.success) {
          localStorage.setItem('dToken', data.token)
          setDToken(data.token)
          toast.success('Doctor Login successful')
        } else {
          toast.error(data.message)
        }
      }
    } catch (error) {
      toast.error('Login failed. Try again.')
      console.log(error)
    }
  }

  return (
    <form onSubmit={onSubmitHandler} className='min-h-[80vh] flex items-center'>
      <div className='flex flex-col gap-3 m-auto items-start p-8 min-w-[340px] sm:min-w-96 border rounded-xl text-[#5e5e5e] text-sm shadow-lg'>
        <p className='text-2xl font-semibold m-auto'><span className='text-primary'> {state} </span> Login</p>
        <div className='w-full'>
          <p>Email</p>
          <input onChange={(e) => setEmail(e.target.value)} value={email} className='border border-[#dadada] rounded w-full p-2 mt-1' type="email" required />
        </div>
        <div className='w-full'>
          <p>Password</p>
          <input onChange={(e) => setPassword(e.target.value)} value={password} className='border border-[#dadada] rounded w-full p-2 mt-1' type="password" required />
        </div>
        {state === 'Doctor' && (
          <div className='w-full'>
            <p>Metamask Wallet</p>
            <div className='flex gap-2 items-center mt-1'>
              <button
                type='button'
                className='bg-black text-white px-3 py-2 rounded-md text-sm'
                onClick={async () => {
                  try {
                    if (!window.ethereum) {
                      toast.error('Metamask not detected')
                      return
                    }
                    const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' })
                    if (accounts && accounts.length > 0) {
                      setWalletOptions(accounts)
                      setWalletAddress(accounts[0])
                      toast.success('Wallet connected')
                    }
                  } catch (error) {
                    console.log(error)
                    toast.error('Failed to connect wallet')
                  }
                }}
              >
                {walletAddress ? 'Reconnect / Change' : 'Connect Metamask'}
              </button>
              {walletAddress && <span className='text-xs text-gray-500 truncate max-w-[160px]'>{walletAddress}</span>}
            </div>
            {walletOptions.length > 1 && (
              <div className='mt-2'>
                <p className='text-xs text-gray-500 mb-1'>Select account to use:</p>
                <select
                  className='border border-[#dadada] rounded w-full p-2 text-xs'
                  value={walletAddress}
                  onChange={(e) => setWalletAddress(e.target.value)}
                >
                  {walletOptions.map((acc) => (
                    <option key={acc} value={acc}>
                      {acc}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
        <button className='bg-primary text-white w-full py-2 rounded-md text-base'>Login</button>

        {
          state === 'Admin'
            ? <p>Doctor Login? <span className='text-primary underline cursor-pointer' onClick={() => setState('Doctor')}>Click Here</span></p>
            : <p>Admin Login? <span className='text-primary underline cursor-pointer' onClick={() => setState('Admin')}>Click Here</span></p>
        }
      </div>
    </form>
  )
}

export default Login