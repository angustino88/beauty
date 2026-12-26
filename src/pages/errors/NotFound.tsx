import { Button, Result } from '@/components/ui/controls';
import { useNavigate } from 'react-router-dom';
import { BuddyResultArt } from '@/features/pixel-buddy';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';

export default function NotFound() {
  useDocumentTitle('Page not found');
  const navigate = useNavigate();

  return (
    <Result
      icon={<BuddyResultArt scene="notFound" />}
      titleAs="h1"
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
