'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase, getImageUrl } from '@/lib/supabaseClient';
import BackButton from '@/components/BackButton';

const MAX_SCORE = 100;

function formatDateTime(value) {
  return new Date(value).toLocaleString('ja-JP', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function CreatorPage() {
  const params = useParams();
  const userId = params?.id;

  const [status, setStatus] = useState('loading'); // loading | notfound | ready | error
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [themes, setThemes] = useState({});

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    async function load() {
      const [profileRes, postsRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, username, avatar_url, bio')
          .eq('id', userId)
          .maybeSingle(),
        supabase
          .from('posts')
          .select('id, theme_id, image_path, created_at, score')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(100),
      ]);

      if (cancelled) return;

      // IDの形式が正しくない場合(22P02)は「見つからない」扱い
      if (profileRes.error?.code === '22P02' || postsRes.error?.code === '22P02') {
        setStatus('notfound');
        return;
      }
      if (profileRes.error || postsRes.error) {
        console.error(profileRes.error ?? postsRes.error);
        setStatus('error');
        return;
      }
      if (!profileRes.data) {
        setStatus('notfound');
        return;
      }

      const userPosts = postsRes.data;
      const themeIds = [...new Set(userPosts.map((p) => p.theme_id))];
      let themeMap = {};

      if (themeIds.length > 0) {
        const { data: rows, error: themeError } = await supabase
          .from('themes')
          .select('id, title')
          .in('id', themeIds);
        if (themeError) {
          console.warn(themeError);
        } else {
          themeMap = Object.fromEntries(rows.map((r) => [r.id, r]));
        }
      }

      if (cancelled) return;
      setProfile(profileRes.data);
      setPosts(userPosts);
      setThemes(themeMap);
      setStatus('ready');
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (status === 'loading') {
    return (
      <div className="container">
        <p className="muted">読み込み中…</p>
      </div>
    );
  }

  if (status === 'notfound') {
    return (
      <div className="container">
        <BackButton />
        <p className="empty">このユーザーは見つかりませんでした。</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="container">
        <BackButton />
        <p className="error" role="alert">
          ユーザー情報を読み込めませんでした。時間をおいて、ページを再読み込みしてください。
        </p>
      </div>
    );
  }

  const name = profile.username ?? 'ユーザー';

  // 実績の計算(得点が付いている投稿だけ対象)
  const scored = posts.filter((p) => p.score != null).map((p) => Number(p.score));
  const best = scored.length > 0 ? Math.max(...scored) : null;
  const average =
    scored.length > 0 ? Math.round(scored.reduce((sum, s) => sum + s, 0) / scored.length) : null;

  return (
    <div className="container">
      <BackButton />

      <section className="mypage__profile creator__profile">
        <div className="mypage__avatar-box">
          {profile.avatar_url ? (
            <img className="avatar mypage__avatar" src={profile.avatar_url} alt="" />
          ) : (
            <span className="avatar avatar--blank mypage__avatar" aria-hidden="true">
              {name.charAt(0)}
            </span>
          )}
        </div>

        <div className="mypage__who">
          <h1 className="mypage__name">{name}</h1>

          <dl className="creator__stats">
            <div className="creator__stat">
              <dt>投稿数</dt>
              <dd>{posts.length}</dd>
            </div>
            <div className="creator__stat">
              <dt>最高得点</dt>
              <dd>{best != null ? `${best} / ${MAX_SCORE}` : '-'}</dd>
            </div>
            <div className="creator__stat">
              <dt>平均得点</dt>
              <dd>{average != null ? `${average} / ${MAX_SCORE}` : '-'}</dd>
            </div>
          </dl>

          {profile.bio ? (
            <p className="creator__bio">{profile.bio}</p>
          ) : (
            <p className="creator__bio muted">自己紹介文はまだありません。</p>
          )}
        </div>
      </section>

      <h2 className="section-title">{name}さんの投稿({posts.length}件)</h2>

      {posts.length === 0 ? (
        <p className="empty">まだ投稿がありません。</p>
      ) : (
        <ul className="grid mypage__list">
          {posts.map((post) => (
            <li key={post.id} className="grid__item">
              <Link href={`/theme/${post.theme_id}`}>
                <img
                  className="grid__image"
                  src={getImageUrl(post.image_path)}
                  alt={`お題「${themes[post.theme_id]?.title ?? ''}」への投稿`}
                  loading="lazy"
                />
              </Link>
              <div className="mypage__meta">
                <p className="mypage__theme">{themes[post.theme_id]?.title ?? 'お題'}</p>
                <p className="mypage__score">
                  {post.score != null ? `${Number(post.score)} / ${MAX_SCORE}点` : '未採点'}
                </p>
              </div>
              <p className="grid__date">{formatDateTime(post.created_at)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}