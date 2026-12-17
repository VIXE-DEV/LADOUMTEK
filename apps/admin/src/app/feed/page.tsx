'use client';

import type { PublicPost, PublicPostStatus } from '@ladoumtek/shared';
import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { SessionActions } from '../../components/session-actions';
import { useSession } from '../../components/session-provider';
import { apiRequest } from '../../lib/api';

const ADMIN_ROLES = [
  'ADMIN_TECHNICAL',
  'ADMIN_LEVEL_1',
  'ADMIN_LEVEL_2',
  'ADMIN_LEVEL_3',
];

export default function FeedPage() {
  const { session } = useSession();
  const [posts, setPosts] = useState<PublicPost[]>([]);
  const [pending, setPending] = useState<PublicPost[]>([]);
  const [content, setContent] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isModerator =
    session?.type === 'ADMINISTRATOR' &&
    session.account?.roles.some((role) => ADMIN_ROLES.includes(role));

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPosts(await apiRequest<PublicPost[]>('/feed'));
      if (isModerator) {
        setPending(await apiRequest<PublicPost[]>('/feed/moderation/pending'));
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Le fil n’a pas pu être chargé.',
      );
    } finally {
      setLoading(false);
    }
  }, [isModerator]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  async function submitPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiRequest<PublicPost>('/feed/posts', {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
      setContent('');
      setMessage('Votre proposition sera visible après modération.');
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La publication a échoué.',
      );
    }
  }

  async function moderate(id: string, status: PublicPostStatus) {
    setError(null);
    try {
      await apiRequest<PublicPost>(`/feed/moderation/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadFeed();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La modération a échoué.',
      );
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-8 px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-green-800">
            Espace public
          </p>
          <h1 className="mt-2 text-3xl font-bold text-green-950">Fil public</h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link className="font-medium text-green-800 underline" href="/">
            Accueil
          </Link>
          <SessionActions />
        </div>
      </header>

      {session?.account?.roles.includes('USER_GENERIC') && (
        <form
          className="grid gap-3 rounded-xl border border-green-100 bg-white p-6 shadow-sm"
          onSubmit={submitPost}
        >
          <label className="grid gap-1 text-sm font-medium">
            Proposer un contenu public
            <textarea
              className="min-h-28 rounded-md border border-slate-300 px-3 py-2"
              maxLength={2000}
              onChange={(event) => setContent(event.target.value)}
              required
              value={content}
            />
          </label>
          <p className="text-sm text-slate-600">
            Les publications sont visibles après validation par un
            administrateur.
          </p>
          <button className="w-fit rounded-md bg-green-800 px-5 py-2.5 font-semibold text-white">
            Envoyer à la modération
          </button>
        </form>
      )}

      {message && (
        <p
          className="rounded-md bg-green-50 px-4 py-3 text-green-900"
          role="status"
        >
          {message}
        </p>
      )}
      {error && (
        <p className="rounded-md bg-red-50 px-4 py-3 text-red-800" role="alert">
          {error}
        </p>
      )}

      {isModerator && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-green-950">
            À modérer ({pending.length})
          </h2>
          {pending.map((post) => (
            <article
              className="rounded-xl border border-amber-200 bg-amber-50 p-5"
              key={post.id}
            >
              <p>{post.content}</p>
              <p className="mt-2 text-sm text-slate-600">
                Par {post.author.username}
              </p>
              <div className="mt-3 flex gap-3">
                <button
                  className="font-semibold text-green-800 underline"
                  onClick={() => void moderate(post.id, 'PUBLISHED')}
                  type="button"
                >
                  Publier
                </button>
                <button
                  className="font-semibold text-red-800 underline"
                  onClick={() => void moderate(post.id, 'REJECTED')}
                  type="button"
                >
                  Rejeter
                </button>
              </div>
            </article>
          ))}
          {pending.length === 0 && (
            <p className="text-slate-600">Aucun contenu en attente.</p>
          )}
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-green-950">
          Publications validées
        </h2>
        {loading ? (
          <p role="status">Chargement du fil…</p>
        ) : posts.length === 0 ? (
          <p className="text-slate-600">Aucune publication pour le moment.</p>
        ) : (
          posts.map((post) => (
            <article
              className="rounded-xl border border-green-100 bg-white p-5 shadow-sm"
              key={post.id}
            >
              <p className="whitespace-pre-wrap">{post.content}</p>
              <p className="mt-3 text-sm text-slate-600">
                {post.author.username} ·{' '}
                {new Date(post.createdAt).toLocaleDateString('fr-FR')}
              </p>
            </article>
          ))
        )}
      </section>
    </main>
  );
}
