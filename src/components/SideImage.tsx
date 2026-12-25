import type { ReactNode } from 'react'

interface SideImageProps {
  src: string
  alt: string
  width: number
  height: number
  children: ReactNode
}

/**
 * Tall image that sticks beside its text while you scroll.
 * Hidden below `md`: put an inline `md:hidden` copy in the text for phones.
 */
export default function SideImage({ src, alt, width, height, children }: SideImageProps) {
  return (
    <div className="md:grid md:grid-cols-[minmax(0,1fr)_16rem] md:gap-10">
      <div className="[&>:first-child]:!mt-0">{children}</div>
      <div className="not-prose mt-2 hidden md:block">
        <img
          className="site-media sticky top-24 w-full"
          src={src}
          alt={alt}
          width={width}
          height={height}
        />
      </div>
    </div>
  )
}
