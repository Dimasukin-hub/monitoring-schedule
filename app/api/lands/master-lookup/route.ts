import { NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/lib/shared/auth';
import masterLookup from '@/lib/labita/masterLand2017_2020.json';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.user) return auth.response;

  try {
    return NextResponse.json({
      success: true,
      data: masterLookup,
    });
  } catch (error: any) {
    console.error('Error serving master lookup:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
