import { useState } from 'react';
import { CONVERSATIONS } from '../../billing/addons/connectContent';
import { OrdersDashboardPreview } from '../../billing/addons/ConnectOrdersDemo';
import { WhatsAppDemoCarousel } from '../../billing/addons/ConnectPhones';
import '../../billing/addons/ConnectLanding.css';

// No site público ficam só as automações que já funcionam (doc 20).
const SITE_CONVERSATIONS = CONVERSATIONS.filter((item) => ['reply', 'status'].includes(item.id));

export function PhonesDemo() {
  const [paused, setPaused] = useState(false);
  return <div className="cx"><WhatsAppDemoCarousel conversations={SITE_CONVERSATIONS} paused={paused} onPause={setPaused} /></div>;
}

export function OrdersDemo() {
  const [paused, setPaused] = useState(false);
  return <div className="cx"><OrdersDashboardPreview paused={paused} onPause={setPaused} /></div>;
}
