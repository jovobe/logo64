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
