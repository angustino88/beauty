import { Button, Result } from '@/components/ui/controls';
import { useNavigate } from 'react-router-dom';
import { BuddyResultArt } from '@/features/pixel-buddy';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';

export default function AccessDenied() {
  useDocumentTitle('Access denied');
  const navigate = useNavigate();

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
        icon={<BuddyResultArt scene="forbidden" />}
        titleAs="h1"
        title="Access denied"
        subTitle="You do not have permission to view this page. Contact your lab administrator if you believe you should have access."
        extra={(
          <Button type="primary" onClick={() => navigate('/dashboard')}>
            Return to dashboard
          </Button>
        )}
      />
    </div>
  );
}
