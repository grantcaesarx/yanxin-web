import type { Metadata } from 'next';
import { InsightScreen } from '@/components/insight/insight-screen';

export const metadata: Metadata = {
  title: '你的洞察卡',
};

export default function InsightPage() {
  return <InsightScreen />;
}