import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pixooClient } from './pixooClient'

const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

function mockResponse(data: object) {
  return { json: () => Promise.resolve(data) }
}

describe('pixooClient.clearDisplay', () => {
  const savedIp = process.env.PIXOO_IP

  beforeEach(() => {
    mockFetch.mockReset()
    delete process.env.PIXOO_IP
  })

  afterEach(() => {
    if (savedIp !== undefined) process.env.PIXOO_IP = savedIp
    else delete process.env.PIXOO_IP
  })

  it('POSTs to the default device IP when PIXOO_IP is unset', async () => {
    mockFetch.mockResolvedValue(mockResponse({ ReturnCode: 0, ReturnMessage: '' }))
    await pixooClient.clearDisplay()
    expect(mockFetch).toHaveBeenCalledWith(
      'http://192.168.178.94:9000/divoom_api',
      expect.anything()
    )
  })

  it('uses PIXOO_IP env var for the device URL', async () => {
    process.env.PIXOO_IP = '10.0.0.99'
    mockFetch.mockResolvedValue(mockResponse({ ReturnCode: 0, ReturnMessage: '' }))
    await pixooClient.clearDisplay()
    expect(mockFetch).toHaveBeenCalledWith(
      'http://10.0.0.99:9000/divoom_api',
      expect.anything()
    )
  })

  it('targets the port given in PIXOO_IP when it is host:port', async () => {
    process.env.PIXOO_IP = '127.0.0.1:41234'
    mockFetch.mockResolvedValue(mockResponse({ ReturnCode: 0, ReturnMessage: '' }))
    await pixooClient.clearDisplay()
    expect(mockFetch).toHaveBeenCalledWith(
      'http://127.0.0.1:41234/divoom_api',
      expect.anything()
    )
  })

  it('sends Channel/SetIndex with SelectIndex 0 as a JSON body', async () => {
    mockFetch.mockResolvedValue(mockResponse({ ReturnCode: 0, ReturnMessage: '' }))
    await pixooClient.clearDisplay()
    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ Command: 'Channel/SetIndex', SelectIndex: 0 })
      }
    )
  })

  it('resolves with the device response when ReturnCode is 0', async () => {
    mockFetch.mockResolvedValue(mockResponse({ ReturnCode: 0, ReturnMessage: '' }))
    await expect(pixooClient.clearDisplay()).resolves.toMatchObject({ ReturnCode: 0 })
  })

  it('throws with ReturnMessage when ReturnCode is non-zero', async () => {
    mockFetch.mockResolvedValue(mockResponse({ ReturnCode: 1, ReturnMessage: 'Display busy' }))
    await expect(pixooClient.clearDisplay()).rejects.toThrow('Display busy')
  })

  it('throws a fallback message when ReturnCode is non-zero and ReturnMessage is empty', async () => {
    mockFetch.mockResolvedValue(mockResponse({ ReturnCode: 3, ReturnMessage: '' }))
    await expect(pixooClient.clearDisplay()).rejects.toThrow('Device returned code 3')
  })

  it('propagates network errors from fetch', async () => {
    mockFetch.mockRejectedValue(new Error('ECONNREFUSED'))
    await expect(pixooClient.clearDisplay()).rejects.toThrow('ECONNREFUSED')
  })
})

describe('pixooClient.showLogo', () => {
  const savedIp = process.env.PIXOO_IP
  const HEX = '000000'.repeat(4096)
  const B64 = Buffer.from(HEX, 'hex').toString('base64')

  beforeEach(() => {
    mockFetch.mockReset()
    delete process.env.PIXOO_IP
  })

  afterEach(() => {
    if (savedIp !== undefined) process.env.PIXOO_IP = savedIp
    else delete process.env.PIXOO_IP
  })

  it('resets the GIF cache before sending', async () => {
    mockFetch.mockResolvedValue(mockResponse({ ReturnCode: 0, ReturnMessage: '' }))
    await pixooClient.showLogo(HEX)
    const firstCall = JSON.parse((mockFetch.mock.calls[0]![1] as { body: string }).body)
    expect(firstCall.Command).toBe('Draw/ResetHttpGifId')
  })

  it('sends Draw/SendHttpGif with base64 RGB data as the second call', async () => {
    mockFetch.mockResolvedValue(mockResponse({ ReturnCode: 0, ReturnMessage: '' }))
    await pixooClient.showLogo(HEX)
    const secondCall = JSON.parse((mockFetch.mock.calls[1]![1] as { body: string }).body)
    expect(secondCall).toMatchObject({
      Command: 'Draw/SendHttpGif',
      PicNum: 1,
      PicWidth: 64,
      PicOffset: 0,
      PicData: B64
    })
  })

  it('resolves with the device response when ReturnCode is 0', async () => {
    mockFetch.mockResolvedValue(mockResponse({ ReturnCode: 0, ReturnMessage: '' }))
    await expect(pixooClient.showLogo(HEX)).resolves.toMatchObject({ ReturnCode: 0 })
  })

  it('throws when the reset call returns a non-zero ReturnCode', async () => {
    mockFetch.mockResolvedValue(mockResponse({ ReturnCode: 2, ReturnMessage: 'Reset error' }))
    await expect(pixooClient.showLogo(HEX)).rejects.toThrow('Reset error')
  })

  it('throws when the SendHttpGif call returns a non-zero ReturnCode', async () => {
    mockFetch
      .mockResolvedValueOnce(mockResponse({ ReturnCode: 0, ReturnMessage: '' }))
      .mockResolvedValueOnce(mockResponse({ ReturnCode: 2, ReturnMessage: 'Draw error' }))
    await expect(pixooClient.showLogo(HEX)).rejects.toThrow('Draw error')
  })
})
