import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { existsSync } from "node:fs";

const sockets = [
	homedir() + "/.docker/run/docker.sock",
	"/var/run/docker.sock",
];
const socket = sockets.find((path) => existsSync(path));
const rooms = [
	"origin",
	"records",
	"live",
	"transition",
	"revisit",
	"anniversary",
];
const phases = ["before", "day", "after", "recollection", "other"];
const types = ["original", "reply", "quote", "repost", "rt"];
const media = ["photo", "video", "any", "none"];
export const pageSize = 24;

export class BadRequest extends Error {}
function check(condition) {
	if (!condition) throw new BadRequest();
}

// psql reads one fixed transaction from stdin. Only base64 characters cross
// the SQL literal boundary. No app credentials, Docker contexts or remote URLs.
async function query(sql, input = {}, write = false) {
	if (!socket) throw Error("Local Docker socket unavailable");
	const encoded = Buffer.from(JSON.stringify(input)).toString("base64");
	const source = `BEGIN ${write ? "" : "READ ONLY"};
    SET LOCAL statement_timeout='18s';
    SET LOCAL max_parallel_workers_per_gather=0;
    SET LOCAL timezone='Asia/Tokyo';
    SELECT convert_from(decode('${encoded}','base64'),'UTF8') as args \\gset
    ${sql}
    COMMIT;`;
	return new Promise((resolve, reject) => {
		const child = execFile(
			"docker",
			[
				"--host",
				"unix://" + socket,
				"exec",
				"-i",
				"supabase_db_wasuta-archive",
				"psql",
				"-X",
				"-qAt",
				"-U",
				"postgres",
				"-d",
				"postgres",
				"-v",
				"ON_ERROR_STOP=1",
			],
			{
				timeout: 25000,
				maxBuffer: 4 * 1024 * 1024,
				env: { PATH: process.env.PATH, HOME: homedir() },
			},
			(err, out) => {
				if (err) return reject(Error("Local database query failed"));
				try {
					resolve(JSON.parse(out.trim()));
				} catch {
					reject(Error("Invalid local database result"));
				}
			},
		);
		child.stdin.on("error", () => reject(Error("Local database unavailable")));
		child.stdin.end(source);
	});
}

const eligible = `r.platform='X' and r.review_status='pending' and not r.content_suppressed
  and r.availability in ('unverified','available') and v.usage_status='unknown'
  and v.content_status in ('body_observed','metadata_only')
  and v.public_metadata ? '_museum_import' and v.published_at is not null
  and r.platform_post_id ~ '^[0-9]+$' and a.platform='X'
  and a.platform_user_id=v.public_metadata->>'author_id'`;
const ownership = `archive_research.source_versions v
  join archive_research.source_records r using(record_key)
  join archive_research.accounts a using(account_key)`;
const columns = `v.version_key as version, r.platform_post_id as id, a.owner_label as name,
  r.account_key as account, v.published_on as day,
  to_char(v.published_at,'HH24:MI') as time,
  'https://x.com/i/status/'||r.platform_post_id as url`;
const prefix = "reading-wall:";
const kind = `case when v.text_content ~* '^[[:space:]]*RT[[:space:]]' then 'rt'
             else v.public_metadata->>'_type' end`;
const photo = `v.public_metadata->'_media' @> '[{"type":"photo"}]'::jsonb`;
const movie = `(v.public_metadata->'_media' @> '[{"type":"video"}]'::jsonb or
  v.public_metadata->'_media' @> '[{"type":"animated_gif"}]'::jsonb)`;
const attached = `(coalesce(jsonb_array_length(v.public_metadata->'_media'),0)>0 or
  coalesce(jsonb_array_length(v.public_metadata#>'{attachments,media_keys}'),0)>0)`;

export function catalog() {
	return query(`select json_build_object(
    'members',(select json_agg(json_build_object('account',account_key,'name',owner_label) order by member_id nulls last)
      from archive_research.accounts where platform='X'),
    'events',(select json_agg(json_build_object('id',event_id,'day',date,'name',event_name) order by date,event_id)
      from public.events where date is not null),
    'total',(select count(*) from archive_research.source_records where platform='X' and not content_suppressed
      and review_status='pending' and availability in ('unverified','available')));`);
}

export function search(input) {
	const {
		account = "",
		from = "",
		to = "",
		q = "",
		type = "",
		attachment = "",
		order = "asc",
		page = 0,
	} = input;
	check(
		[account, from, to, q, type, attachment, order].every(
			(v) => typeof v === "string",
		),
	);
	check(
		q.length <= 120 &&
			!q.includes("\0") &&
			account.length <= 80 &&
			Number.isInteger(page) &&
			page >= 0 &&
			page <= 100000,
	);
	check(
		["asc", "desc"].includes(order) &&
			(!type || types.includes(type)) &&
			(!attachment || media.includes(attachment)),
	);
	for (const date of [from, to])
		if (date)
			check(
				/^(19|20)\d\d-\d\d-\d\d$/.test(date) &&
					Number.isFinite(Date.parse(date)) &&
					new Date(date).toISOString().startsWith(date),
			);
	check(!from || !to || from <= to);
	const clauses = [eligible];
	if (account) clauses.push("r.account_key=(:'args'::jsonb->>'account')");
	if (from) clauses.push("v.published_at >= (:'args'::jsonb->>'from')::date");
	if (to) clauses.push("v.published_at < (:'args'::jsonb->>'to')::date+1");
	if (q.trim())
		clauses.push("strpos(lower(v.text_content),lower(:'args'::jsonb->>'q'))>0");
	if (type) clauses.push(`(${kind})=(:'args'::jsonb->>'type')`);
	if (attachment)
		clauses.push(
			{ photo, video: movie, any: attached, none: "not " + attached }[
				attachment
			],
		);
	// Select one current ZIP version per post before paging. Browser partials
	// and older matches must never displace the current version.
	clauses.push(`not exists (select 1 from archive_research.source_versions newer
    where newer.record_key=v.record_key and newer.public_metadata ? '_museum_import'
      and (newer.observed_at,newer.version_key)>(v.observed_at,v.version_key))`);
	return query(
		`with hits as materialized (
    select v.version_key,v.published_at from ${ownership} where ${clauses.join(" and ")}
  ), slice as (select * from hits order by published_at ${order},version_key ${order}
    offset ${page * pageSize} limit ${pageSize})
  select json_build_object('count',(select count(*) from hits),'size',${pageSize},
    'rows',coalesce((select json_agg(row_to_json(t)) from (
      select ${columns},v.text_content as body, ${kind} as kind, ${photo} as photo,
        ${movie} as video, ${attached} as attached
      from ${ownership} join slice s on s.version_key=v.version_key
      order by s.published_at ${order},s.version_key ${order}
    ) t),'[]'));`,
		{ account, from, to, q: q.trim(), type },
	);
}

export function selections() {
	return query(`select coalesce(json_agg(row_to_json(t)),'[]') from (
    select ${columns}, p.locator, e.proposal_key as key, e.summary,
      split_part(e.proposal_key,':',2) as room, split_part(e.proposal_key,':',3) as phase,
      e.event_id as event, ev.event_name as title, ev.date as event_day
    from archive_research.editorial_proposals e join archive_research.passages p using(passage_key)
    join archive_research.source_versions v using(version_key)
    join archive_research.source_records r using(record_key)
    join archive_research.accounts a using(account_key)
    left join public.events ev using(event_id)
    where e.proposal_key like '${prefix}%' and e.review_status='pending'
      and p.review_status='pending' and ${eligible} and (${kind}) in ('original','quote','reply')
    order by v.published_at,v.version_key
  ) t;`);
}

export function change(input, remove = false) {
	const { room, phase, event, version, summary, locator } = input;
	check(rooms.includes(room) && phases.includes(phase));
	check(
		event === null ||
			(Number.isSafeInteger(event) && event > 0 && event <= 2147483647),
	);
	check(
		typeof version === "string" && /^x:\d{1,22}:[a-f0-9]{64}$/.test(version),
	);
	const key = `${prefix}${room}:${phase}:${event ?? 0}:${version}`;
	const record = version.split(":").slice(0, 2).join(":");
	const lock =
		"select archive_research.lock_source(:'args'::jsonb->>'record');";
	if (remove)
		return query(
			`${lock}
    with removed as (delete from archive_research.editorial_proposals
      where proposal_key=(:'args'::jsonb->>'key') and review_status='pending' returning 1)
    select count(*) from removed;`,
			{ key, record },
			true,
		);
	check(
		[summary, locator].every(
			(t) => typeof t === "string" && t.trim() && !t.includes("\0"),
		),
	);
	check(summary.length <= 100 && locator.length <= 120);
	return query(
		`${lock}
    with args as (select :'args'::jsonb x), candidate as (
      select v.version_key,x from ${ownership} cross join args
        left join public.events ev on ev.event_id=(x->>'event')::int
      where v.version_key=x->>'version' and ${eligible} and (${kind}) in ('original','quote','reply')
        and v.content_status='body_observed' and nullif(trim(v.text_content),'') is not null
        and ((x->>'event') is null or (ev.date is not null and case x->>'phase'
          when 'before' then v.published_on<ev.date when 'day' then v.published_on=ev.date
          when 'after' then v.published_on>=ev.date when 'recollection' then v.published_on>ev.date
          else true end))
    ), passage as (
      insert into archive_research.passages(passage_key,version_key,locator)
      select 'reading-locator:'||version_key||':'||md5(x->>'locator'), version_key,x->>'locator' from candidate
      on conflict(passage_key) do update set locator=excluded.locator
        where passages.review_status='pending' and passages.version_key=excluded.version_key and passages.locator=excluded.locator
      returning passage_key
    ), saved as (
      insert into archive_research.editorial_proposals(proposal_key,passage_key,summary,event_id)
      select x->>'key', passage_key, x->>'summary', (x->>'event')::int from passage cross join args
      on conflict(proposal_key) do nothing returning 1)
    select count(*) from saved;`,
		{
			key,
			record,
			version,
			phase,
			event,
			summary: summary.trim(),
			locator: locator.trim(),
		},
		true,
	);
}
