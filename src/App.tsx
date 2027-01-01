import React, { useEffect, useState } from 'react';
import { AppSnapshot, StaticGameData } from './shared/types';
import { MainApp } from './windows/MainApp';
import { InGameOverlay } from './windows/InGameOverlay';
import { TabGoldOverlay } from './windows/TabGoldOverlay';

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('window') || 'main';

  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [staticData, setStaticData] = useState<StaticGameData | null>(null);

  useEffect(() => {
    let mounted = true;
    const api = window.leagueFriendly;
    if (!api) return;

    void api.getSnapshot().then((s) => {
      if (mounted) setSnapshot(s);
    });
    void api.getStaticData().then((d) => {
      if (mounted) setStaticData(d);
    });

    const unsub = api.onSnapshot((next) => {
      if (mounted) setSnapshot(next);
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  // Re-fetch static data if language or version changes
  useEffect(() => {
    if (!snapshot?.staticDataReady) return;
    if (!staticData || staticData.language !== snapshot.settings.language || staticData.version !== snapshot.staticVersion) {
      void window.leagueFriendly.getStaticData().then(setStaticData);
    }
  }, [snapshot?.staticDataReady, snapshot?.settings.language, snapshot?.staticVersion, staticData]);

  if (mode === 'tab-gold') {
    return <TabGoldOverlay snapshot={snapshot} staticData={staticData} />;
  }

  if (mode === 'overlay') {
    return <InGameOverlay snapshot={snapshot} staticData={staticData} />;
  }

  return <MainApp snapshot={snapshot} staticData={staticData} />;
}
