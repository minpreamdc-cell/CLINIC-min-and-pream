declare module 'cloudflare:workers' {
  export const env: {
    DB?: any;
    CLOUDFLARE_BACKUP_WORKER_URL?: string;
    AUTH_SECRET?: string;
    [key: string]: any;
  };
}
