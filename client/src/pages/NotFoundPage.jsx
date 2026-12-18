import { Link } from 'react-router-dom';

export default function NotFoundPage({ message = "The page you're looking for doesn't exist." }) {
  return (
    <div className="container page">
      <div className="empty-state">
        <p className="empty-title">Not found</p>
        <p className="empty-body">{message}</p>
        <Link to="/groups" className="btn btn-primary">
          Back to groups
        </Link>
      </div>
    </div>
  );
}
