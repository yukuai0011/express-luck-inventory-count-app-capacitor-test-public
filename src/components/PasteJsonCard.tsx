import { useState, type ChangeEvent } from 'react';
import { Button, TextArea } from '@heroui/react';
import { parseQr } from '@/lib/parse';
import type { RecordingInfo } from '@/types';

type Props = {
  onApi: (apiEndpoint: string) => void;
  onInfo: (info: RecordingInfo) => void;
};

export function PasteJsonCard({ onApi, onInfo }: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleDetect = () => {
    setError(null);
    const result = parseQr(text.trim());
    if (!result) {
      setError('Not valid JSON or unexpected format.');
      return;
    }
    if (result.kind === 'api') onApi(result.apiEndpoint);
    else onInfo(result.info);
    setText('');
  };

  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-600">Paste JSON instead</p>
      <TextArea
        value={text}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value)}
        placeholder='{"apiEndpoint":"<https://...>"} or {"orderNo":"1234","recordingNo":1,"locationCode":"FG HU"}'
        autoCapitalize="none"
        rows={3}
        fullWidth
      />
      <div className="flex items-center gap-3">
        <Button size="sm" variant="secondary" onPress={handleDetect}>
          Detect
        </Button>
        {error ? <span className="text-sm text-rose-600">{error}</span> : null}
      </div>
    </div>
  );
}
