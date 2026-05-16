interface DeviceResponse {
  ReturnCode: number
  ReturnMessage: string
}

async function callDevice(command: string, payload: Record<string, unknown> = {}): Promise<DeviceResponse> {
  const ip = process.env.PIXOO_IP ?? '192.168.178.94'
  const response = await fetch(`http://${ip}:9000/divoom_api`, {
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
  showLogo: async (hexString: string) => {
    await callDevice('Draw/ResetHttpGifId')
    const picData = Buffer.from(hexString, 'hex').toString('base64')
    return callDevice('Draw/SendHttpGif', {
      PicNum: 1,
      PicWidth: 64,
      PicOffset: 0,
      PicSpeed: 1000,
      PicData: picData,
    })
  },
}
