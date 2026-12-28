export interface AccessTokenConfig {
  key: Buffer;
  issuer: string;
  audience: string;
  ttlSeconds: number;
}
