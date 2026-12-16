"use client";

/** Shows a draft exactly as the site would. The link's token (after the #) names one post and lasts a day. */

import { useEffect, useState } from "react";
import BlogArticle from "@/components/BlogArticle";
import type { BlogImage, BlogPost } from "@/lib/blog-types";
import b from "@/components/blog/blog.module.css";

type State = { post: BlogPost } | { error: string } | null;

export default function BlogPreview({ api }: { api: string }) {
  const [state, setState] = useState<State>(null);

  useEffect(() => {
    const token = window.location.hash.slice(1);
    if (!api) return setState({ error: "This build of the site is not connected to the blog." });
    if (!token) return setState({ error: "Open the preview from the Blog tab in the admin console." });
    fetch(`${api}/api/blog/preview/?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const body = await res.json();
        setState(res.ok ? { post: body } : { error: body.detail });
      })
      .catch(() => setState({ error: "The preview could not load. Try again in a moment." }));
  }, [api]);

  if (state && "post" in state) {
    return <BlogArticle post={state.post} imageSrc={(image: BlogImage) => `${api}/api/blog/media/${image.id}.${image.ext}`} />;
  }
  return (
    <p className={b.empty} role="status">
      <b>{state ? "No preview" : "Loading the preview"}</b>
      {state?.error}
    </p>
  );
}
