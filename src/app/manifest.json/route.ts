import manifest from "../manifest";

export async function GET() {
  return Response.json(manifest());
}
