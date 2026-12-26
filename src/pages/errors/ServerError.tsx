import { Button, Result } from '@/components/ui/controls';
import { useNavigate } from 'react-router-dom';
import { BuddyResultArt } from '@/features/pixel-buddy';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';

/** `onRetry` loads the data again in place; without it (the /500 page) the button goes back to the page that failed. */
export default function ServerError({ onRetry }: { onRetry?: () => void }) {
  useDocumentTitle('Service unavailable');
  const navigate = useNavigate();

  return (
    <Result
      icon={<BuddyResultArt scene="serverError" />}
      titleAs="h1"
      title="Service temporarily unavailable"
      subTitle="The server could not complete your request. Please try again in a few moments."
      extra={(
        <Button type="primary" onClick={onRetry ?? (() => navigate(-1))}>
          {onRetry ? 'Try again' : 'Go back'}
        </Button>
      )}
    />
  );
}
