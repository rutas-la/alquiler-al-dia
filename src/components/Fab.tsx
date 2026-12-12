import React from 'react';
import { Button } from './ui';

/** Floating main action at the bottom of a tab. */
export function Fab({ title, onPress, testID }: { title: string; onPress: () => void; testID?: string }) {
  return (
    <Button
      testID={testID}
      title={title}
      onPress={onPress}
      style={{ position: 'absolute', left: 16, right: 16, bottom: 14, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, elevation: 4 }}
    />
  );
}
