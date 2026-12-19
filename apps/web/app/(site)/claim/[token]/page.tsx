import ClaimPortal from "./ClaimPortal";

export default async function ClaimPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ClaimPortal token={decodeURIComponent(token)} />;
}
