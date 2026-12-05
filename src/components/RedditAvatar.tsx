import Image from "next/image";
import "./RedditAvatar.css";

const assets = {
  community: { src: "/images/reddit-saas-community.jpg", alt: "r/SaaS logo" },
  creator: { src: "/images/reddit-creator-avatar.png", alt: "Reddit creator avatar" },
  author: { src: "/images/reddit-author-avatar.png", alt: "Reddit user avatar" },
};

export function RedditAvatar({ kind, className = "" }: {
  kind: keyof typeof assets;
  className?: string;
}) {
  return (
    <Image
      src={assets[kind].src}
      alt={assets[kind].alt}
      width={34}
      height={34}
      sizes="34px"
      className={`reddit-illustration-avatar ${className}`}
    />
  );
}
