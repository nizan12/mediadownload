import json
import os
import re
import sys
import urllib.parse
import requests
import instaloader


IG_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"


def extract_shortcode(url_or_code: str) -> str | None:
    match = re.search(r"instagram\.com/(?:p|reel|reels|tv)/([A-Za-z0-9_-]+)", url_or_code)
    if match:
        return match.group(1)
    if re.fullmatch(r"[A-Za-z0-9_-]{5,30}", url_or_code.strip()):
        return url_or_code.strip()
    return None


def shortcode_to_media_id(shortcode: str) -> int:
    media_id = 0
    for ch in shortcode:
        media_id = (media_id * 64) + IG_ALPHABET.index(ch)
    return media_id


def fetch_via_v1_api(session_id: str, shortcode: str):
    media_id = shortcode_to_media_id(shortcode)
    session = requests.Session()
    session.cookies.set("sessionid", session_id, domain=".instagram.com")
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "X-IG-App-ID": "936619743392459",
        "Referer": f"https://www.instagram.com/reel/{shortcode}/",
        "Accept": "*/*",
    }
    resp = session.get(
        f"https://www.instagram.com/api/v1/media/{media_id}/info/",
        headers=headers,
        timeout=15,
    )
    if resp.status_code != 200:
        return None
    payload = resp.json()
    items_raw = payload.get("items") or []
    if not items_raw:
        return None

    item = items_raw[0]
    results = []

    carousel = item.get("carousel_media")
    if carousel:
        for node in carousel:
            vids = node.get("video_versions") or []
            imgs = (node.get("image_versions2") or {}).get("candidates") or []
            thumb = imgs[0]["url"] if imgs else ""
            if vids:
                results.append({"url": vids[0]["url"], "thumbnail": thumb, "type": "video"})
            elif thumb:
                results.append({"url": thumb, "thumbnail": thumb, "type": "image"})
    else:
        vids = item.get("video_versions") or []
        imgs = (item.get("image_versions2") or {}).get("candidates") or []
        thumb = imgs[0]["url"] if imgs else ""
        if vids:
            results.append({"url": vids[0]["url"], "thumbnail": thumb, "type": "video"})
        elif thumb:
            results.append({"url": thumb, "thumbnail": thumb, "type": "image"})

    if not results:
        return None

    caption_text = ((item.get("caption") or {}).get("text") or "").strip()
    first_line = caption_text.splitlines()[0] if caption_text else ""
    owner = (item.get("user") or {}).get("username") or "instagram"
    title = first_line[:120] if first_line else f"Instagram @{owner}"

    return {"status": True, "title": title, "owner": owner, "data": results}


def main() -> None:
    if len(sys.argv) < 2:
        print(json.dumps({"status": False, "msg": "URL Instagram tidak diberikan."}))
        return

    raw_input = sys.argv[1]
    shortcode = extract_shortcode(raw_input)
    if not shortcode:
        print(json.dumps({"status": False, "msg": "Shortcode Instagram tidak valid. Gunakan tautan /p/, /reel/, atau /reels/."}))
        return

    loader = instaloader.Instaloader(
        quiet=True,
        download_pictures=False,
        download_videos=False,
        download_video_thumbnails=False,
        download_geotags=False,
        download_comments=False,
        save_metadata=False,
        max_connection_attempts=2,
    )

    ig_user = os.environ.get("INSTALOADER_USER", "").strip()
    ig_session_id = os.environ.get("INSTALOADER_SESSIONID", "").strip()
    ig_session_file = os.environ.get("INSTALOADER_SESSION_FILE", "").strip()

    if ig_session_id:
        # Try fast authenticated v1 media info API first with a clean session
        try:
            v1_result = fetch_via_v1_api(ig_session_id, shortcode)
            if v1_result:
                print(json.dumps(v1_result, ensure_ascii=False))
                return
        except Exception:
            pass

        # Fallback to instaloader context
        session = loader.context._session
        session.cookies.set("sessionid", ig_session_id, domain=".instagram.com")
        decoded_id = urllib.parse.unquote(ig_session_id)
        ds_user_id = decoded_id.split(":")[0]
        if ds_user_id.isdigit():
            session.cookies.set("ds_user_id", ds_user_id, domain=".instagram.com")
        if ig_user:
            loader.context.username = ig_user
    elif ig_user:
        try:
            if ig_session_file:
                loader.load_session_from_file(ig_user, ig_session_file)
            else:
                loader.load_session_from_file(ig_user)
        except Exception:
            pass

    try:
        post = instaloader.Post.from_shortcode(loader.context, shortcode)
        items = []

        if post.typename == "GraphSidecar":
            for node in post.get_sidecar_nodes():
                if node.is_video and node.video_url:
                    items.append({
                        "url": node.video_url,
                        "thumbnail": node.display_url or "",
                        "type": "video",
                    })
                elif node.display_url:
                    items.append({
                        "url": node.display_url,
                        "thumbnail": node.display_url,
                        "type": "image",
                    })
        elif post.is_video and post.video_url:
            items.append({
                "url": post.video_url,
                "thumbnail": post.url or "",
                "type": "video",
            })
        elif post.url:
            items.append({
                "url": post.url,
                "thumbnail": post.url,
                "type": "image",
            })

        if not items:
            print(json.dumps({"status": False, "msg": "Tidak ada media yang ditemukan pada postingan ini."}))
            return

        caption = (post.caption or "").strip().splitlines()[0] if post.caption else ""
        title = caption[:120] if caption else f"Instagram @{post.owner_username}"

        print(json.dumps({
            "status": True,
            "title": title,
            "owner": post.owner_username,
            "data": items,
        }, ensure_ascii=False))
    except instaloader.exceptions.LoginRequiredException:
        print(json.dumps({
            "status": False,
            "msg": "Instagram meminta login untuk postingan ini atau sessionid sudah kedaluwarsa.",
        }))
    except instaloader.exceptions.PrivateProfileNotFollowedException:
        print(json.dumps({
            "status": False,
            "msg": "Akun Instagram bersifat privat dan tidak bisa diakses.",
        }))
    except instaloader.exceptions.BadResponseException as exc:
        print(json.dumps({
            "status": False,
            "msg": f"Instagram menolak permintaan ({str(exc)}).",
        }))
    except instaloader.exceptions.QueryReturnedNotFoundException:
        print(json.dumps({
            "status": False,
            "msg": "Postingan atau Reel Instagram tidak ditemukan.",
        }))
    except Exception as exc:
        print(json.dumps({
            "status": False,
            "msg": f"Gagal mengambil data Instagram: {str(exc)}",
        }))


if __name__ == "__main__":
    main()
