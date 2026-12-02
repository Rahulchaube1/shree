import { notFound } from 'next/navigation';
import { sectorBySlug } from '@/lib/sectors/catalog';
import Workspace from '@/components/sectors/Workspace';
type Props = { params: Promise<{ sector: string }> };
export async function generateMetadata({ params }: Props) {
  const s = sectorBySlug((await params).sector);
  return s
    ? { title: s.name + ' · Qknows', description: s.summary }
    : { title: 'Sector not found · Qknows' };
}
export default async function SectorPage({ params }: Props) {
  const s = sectorBySlug((await params).sector);
  if (!s) notFound();
  return <Workspace sector={s} />;
}
