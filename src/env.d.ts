/// <reference path="../.astro/types.d.ts" />

declare const process: {
  cwd(): string;
  env: Record<string, string | undefined>;
};

declare module 'node:fs' {
  const fs: {
    existsSync(path: string): boolean;
    readdirSync(path: string): string[];
    readFileSync(path: string, encoding: string): string;
  };
  export default fs;
}

declare module 'node:path' {
  const path: {
    resolve(...paths: string[]): string;
    join(...paths: string[]): string;
  };
  export default path;
}
