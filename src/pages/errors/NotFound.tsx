import { Button, Result } from 'antd';
import { useNavigate } from 'react-router-dom';
import { BuddyResultArt, usePixelBuddyEnabled } from '@/features/pixel-buddy';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';

export default function NotFound() {
  useDocumentTitle('Page not found');
  const navigate = useNavigate();
  const showBuddy = usePixelBuddyEnabled();

  return (
    <Result
      status={showBuddy ? undefined : '404'}
      icon={showBuddy ? <BuddyResultArt scene="notFound" caption="Pip checked under every bench. Nothing here." /> : undefined}
      title="Page not found"
      subTitle="The page you are looking for does not exist or may have been moved."
      extra={(
        <Button type="primary" onClick={() => navigate('/')}>
          Return to Home
        </Button>
      )}
    />
  );
}
