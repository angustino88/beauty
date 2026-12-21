import { Button, Result } from '@/components/ui/controls';
import { useNavigate } from 'react-router-dom';
import { BuddyResultArt } from '@/features/pixel-buddy';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';

export default function ServerError() {
  useDocumentTitle('Service unavailable');
  const navigate = useNavigate();

  return (
    <Result
      icon={<BuddyResultArt scene="serverError" />}
      title="Service temporarily unavailable"
      subTitle="The server could not complete your request. Please try again in a few moments."
      extra={(
        <Button type="primary" onClick={() => navigate(-1)}>
          Go Back
        </Button>
      )}
    />
  );
}
