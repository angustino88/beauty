import { Button, Result } from 'antd';
import { useNavigate } from 'react-router-dom';
import { BuddyResultArt, usePixelBuddyEnabled } from '@/features/pixel-buddy';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';

export default function AccessDenied() {
  useDocumentTitle('Access denied');
  const navigate = useNavigate();
  const showBuddy = usePixelBuddyEnabled();

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '60vh',
        width: '100%',
      }}
    >
      <Result
        status={showBuddy ? undefined : '403'}
        icon={showBuddy ? <BuddyResultArt scene="accessDenied" caption="Pip would let you in, but Pip has no key." /> : undefined}
        title="Access denied"
        subTitle="You do not have permission to view this page. Contact your lab administrator if you believe you should have access."
        extra={(
          <Button type="primary" onClick={() => navigate('/dashboard')}>
            Return to Dashboard
          </Button>
        )}
      />
    </div>
  );
}
