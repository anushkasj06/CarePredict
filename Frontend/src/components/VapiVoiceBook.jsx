import { Mic } from 'lucide-react'

const VAPI_CALL_URL = 'https://vapi.ai?demo=true&shareKey=f2a7047d-875c-45f8-a2da-8fd6198caeb7&assistantId=bd62fe59-af5b-4a42-bcf5-ed85224d1a0b'

export default function VapiVoiceBook() {
  const startCall = () => {
    window.open(VAPI_CALL_URL, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className='space-y-2'>
      <p className='text-xs text-blue-100 font-semibold'>BOOK WITH VOICE</p>
      <p className='text-xs text-blue-200'>Talk to assistant to book an appointment</p>
      <button
        type='button'
        onClick={startCall}
        className='w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 text-white py-2.5 rounded-lg text-sm font-semibold transition'
      >
        <Mic className='w-4 h-4' />
        Open voice call
      </button>
      <p className='text-xs text-blue-300'>Allow microphone when prompted in the new tab</p>
    </div>
  )
}
