/** GET and PATCH /api/v1/client/me response. `phone`/`email` are login identifiers: read-only. */
export interface ClientProfile {
  id: string;
  fullName: string | null;
  nic: string | null;
  phone: string | null;
  email: string | null;
  province: string | null;
  district: string | null;
  city: string | null;
  streetAddress: string | null;
}

/** POST /api/v1/client/auth/register body. */
export interface RegisterClientRequest {
  fullName: string;
  nic: string;
  province: string;
  district: string;
  city: string;
  streetAddress: string;
}

/** PATCH /api/v1/client/me body. Send province, district and city together. */
export type UpdateClientProfileRequest = Partial<RegisterClientRequest>;
