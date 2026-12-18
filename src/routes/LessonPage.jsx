import { useParams } from 'react-router-dom';
import { getContent } from '../content/registry.js';
import LessonView from '../components/LessonView.jsx';
import BackLink from '../components/ui/BackLink.jsx';
import NotFoundPage from './NotFoundPage.jsx';

export default function LessonPage() {
  const id = useParams()['*'];
  const content = getContent(id);

  if (!content || content.kind !== 'lesson') return <NotFoundPage />;

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-white">
      <BackLink to="/lessons" label="Bookish Training" />
      <LessonView key={content.id} lesson={content} />
    </div>
  );
}
