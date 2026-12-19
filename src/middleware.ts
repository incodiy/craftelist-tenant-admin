import { NextResponse, type NextRequest } from "next/server";

export const SURFACE_HEADER = "X-Craftelist-Surface";
export const SURFACE_VALUE = "tenant-admin";

export function middleware(_request: NextRequest) {
  const response = NextResponse.next();
  response.headers.set(SURFACE_HEADER, SURFACE_VALUE);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
