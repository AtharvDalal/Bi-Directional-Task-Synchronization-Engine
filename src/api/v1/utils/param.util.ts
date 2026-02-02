export function getStringParam(
    param: string | string[] | undefined,
    name: string
  ): string {
    if (!param) {
      throw new Error(`Missing param: ${name}`);
    }
  
    if (Array.isArray(param)) {
      return param[0];
    }
  
    return param;
  }
  