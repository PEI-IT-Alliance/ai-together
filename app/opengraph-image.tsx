import { ImageResponse } from 'next/og'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'AI Together, the weekly AI session at The Foundry'

// Default social card for every page without its own (hubs, presenters,
// recaps, standing pages). Session pages ship their own opengraph-image.
export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px',
          background: 'linear-gradient(150deg, #7a2a24 0%, #4a1116 45%, #2e0a0e 100%)',
          color: '#f4e9d6',
          fontFamily: 'serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 26,
            letterSpacing: 4,
            textTransform: 'uppercase',
            color: '#fbcf5c',
          }}
        >
          A PEI IT Alliance program
        </div>
        <div style={{ display: 'flex', fontSize: 120, lineHeight: 1, color: '#fbcf5c' }}>
          AI Together
        </div>
        <div style={{ display: 'flex', fontSize: 34, color: '#f0e4d2' }}>
          The weekly AI session at The Foundry, Charlottetown
        </div>
      </div>
    ),
    size,
  )
}
