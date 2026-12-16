-- ランキング用のデータベース（GAME_SPEC 13）。
-- 方針
--   - アプリ（匿名の公開キー）はテーブルを直接読み書きできない（RLS を有効にして、許可を1つも作らない）
--   - 書き込みは Edge Function「submit-score」だけ。プレイを再現して検証した記録だけを入れる
--   - 読み出しは関数 get_ranking / get_my_rank だけ（名前・値・日時だけを返し、ID や合言葉は返さない）
--   - 個人情報は持たない。プレイヤーは端末で作った匿名ID、名前はIDから自動で決めたもの

create table if not exists public.players (
  id uuid primary key,
  -- 端末の合言葉そのものではなく、SHA-256 のハッシュだけを保存する
  secret_hash text not null,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  submission_id uuid not null unique,
  player_id uuid not null references public.players (id) on delete cascade,
  mode text not null check (mode in ('normal', 'daily')),
  challenge_id text check (challenge_id ~ '^\d{4}-\d{2}-\d{2}$'),
  seed bigint not null,
  engine_version int not null,
  score int not null check (score >= 0),
  cleared boolean not null,
  clear_time_ms int check (clear_time_ms is null or clear_time_ms > 0),
  hits int not null,
  perfect int not null,
  good int not null,
  miss int not null,
  max_combo int not null,
  play_time_ms int not null,
  pause_count int not null default 0,
  paused_ms int not null default 0,
  app_version text,
  played_at timestamptz,
  created_at timestamptz not null default now(),
  constraint daily_has_challenge check ((mode = 'daily') = (challenge_id is not null))
);

create index if not exists scores_mode_created on public.scores (mode, created_at);
create index if not exists scores_player_created on public.scores (player_id, created_at);
create index if not exists scores_challenge on public.scores (challenge_id) where challenge_id is not null;

alter table public.players enable row level security;
alter table public.scores enable row level security;
revoke all on public.players from anon, authenticated;
revoke all on public.scores from anon, authenticated;

-- 期間の始まり（日本時間）。day：今日、week：今週の月曜、month：今月1日、all：最初から
create or replace function public.period_start(p_period text)
returns timestamptz
language sql
stable
set search_path = public
as $$
  select case p_period
    when 'day' then date_trunc('day', now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo'
    when 'week' then date_trunc('week', now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo'
    when 'month' then date_trunc('month', now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo'
    else '-infinity'::timestamptz
  end
$$;

-- プレイヤーごとのいちばん良い記録
--   score：総合スコア（大きいほど上）  time：最速クリア（小さいほど上、クリアした記録だけ）
--   perfect：PERFECT最多（大きいほど上） daily：その日のデイリーチャレンジのスコア（1日3回までのうち最高）
-- ord は並べ替え用の値（小さいほど上）
create or replace function public.ranking_best(p_board text, p_period text, p_challenge text)
returns table (player_id uuid, value int, ord bigint, achieved_at timestamptz)
language sql
stable
set search_path = public
as $$
  select distinct on (s.player_id)
    s.player_id,
    case p_board when 'time' then s.clear_time_ms when 'perfect' then s.perfect else s.score end as value,
    case p_board when 'time' then s.clear_time_ms::bigint when 'perfect' then -s.perfect::bigint else -s.score::bigint end as ord,
    s.created_at as achieved_at
  from public.scores s
  where
    case
      when p_board = 'daily' then s.mode = 'daily' and s.challenge_id = p_challenge
      else s.mode = 'normal' and s.created_at >= public.period_start(p_period)
    end
    and (p_board <> 'time' or (s.cleared and s.clear_time_ms is not null))
  order by
    s.player_id,
    case p_board when 'time' then s.clear_time_ms::bigint when 'perfect' then -s.perfect::bigint else -s.score::bigint end,
    s.created_at
$$;

create or replace function public.check_board(p_board text, p_period text, p_challenge text)
returns void
language plpgsql
immutable
as $$
begin
  if p_board not in ('score', 'time', 'perfect', 'daily') then raise exception 'bad board'; end if;
  if p_period not in ('day', 'week', 'month', 'all') then raise exception 'bad period'; end if;
  if p_board = 'daily' and (p_challenge is null or p_challenge !~ '^\d{4}-\d{2}-\d{2}$') then raise exception 'bad challenge'; end if;
end
$$;

-- ランキングの上位（アプリが呼ぶ）
create or replace function public.get_ranking(p_board text, p_period text default 'all', p_challenge text default null, p_limit int default 50)
returns table (rank bigint, name text, value int, achieved_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.check_board(p_board, p_period, p_challenge);
  return query
    select rank() over (order by b.ord) as rank, p.name, b.value, b.achieved_at
    from public.ranking_best(p_board, p_period, p_challenge) b
    join public.players p on p.id = b.player_id
    order by b.ord, b.achieved_at
    limit greatest(1, least(coalesce(p_limit, 50), 100));
end
$$;

-- 自分の順位（アプリが呼ぶ）。記録がなければ0行
create or replace function public.get_my_rank(p_player uuid, p_board text, p_period text default 'all', p_challenge text default null)
returns table (rank bigint, value int, total bigint, name text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.check_board(p_board, p_period, p_challenge);
  return query
    with b as (select * from public.ranking_best(p_board, p_period, p_challenge)),
    r as (select b.player_id, b.value, rank() over (order by b.ord) as rank, count(*) over () as total from b)
    select r.rank, r.value, r.total, p.name
    from r join public.players p on p.id = r.player_id
    where r.player_id = p_player;
end
$$;

revoke all on function public.ranking_best(text, text, text) from public;
revoke all on function public.period_start(text) from public;
grant execute on function public.get_ranking(text, text, text, int) to anon, authenticated;
grant execute on function public.get_my_rank(uuid, text, text, text) to anon, authenticated;
