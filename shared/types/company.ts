/** A Company as `GET /api/companies` returns it. */
export interface Company {
  id: string
  name: string
  bgColor: string
  border: number
  /** Device backlight while Shown, 1–100. */
  brightness: number
  logoPath: string
  createdAt: string
  updatedAt: string
}

/** A save's result when it also touched the device: `deviceError` reports a device failure the save survived. */
export type WithDeviceError<T> = T & { deviceError?: string }
