interface DeviceResponse {
  ReturnCode: number
  ReturnMessage: string
}

const DEFAULT_DEVICE_PORT = 9000

// PIXOO_IP is `host` or `host:port`; a plain host targets the device's port 9000.
// There is no default: every network is different, so an unset PIXOO_IP is an error.
function deviceUrl(): string {
  const address = process.env.PIXOO_IP?.trim()
  if (!address) {
    throw new Error('PIXOO_IP is not set: set it to the IP address of your Pixoo64 (see README)')
  }
  const hostAndPort = address.includes(':') ? address : `${address}:${DEFAULT_DEVICE_PORT}`
  return `http://${hostAndPort}/divoom_api`
}

async function callDevice(command: string, payload: Record<string, unknown> = {}): Promise<DeviceResponse> {
  const response = await fetch(deviceUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ Command: command, ...payload })
  })
  const data = await response.json() as DeviceResponse
  if (data.ReturnCode !== 0) {
    throw new Error(data.ReturnMessage || `Device returned code ${data.ReturnCode}`)
  }
  return data
}

export const pixooClient = {
  clearDisplay: () => callDevice('Channel/SetIndex', { SelectIndex: 0 }),
  setBrightness: (brightness: number) => callDevice('Channel/SetBrightness', { Brightness: brightness }),
  showLogo: async (hexString: string) => {
    await callDevice('Draw/ResetHttpGifId')
    const picData = Buffer.from(hexString, 'hex').toString('base64')
    return callDevice('Draw/SendHttpGif', {
      PicNum: 1,
      PicWidth: 64,
      PicOffset: 0,
      PicSpeed: 1000,
      PicData: picData
    })
  }
}
