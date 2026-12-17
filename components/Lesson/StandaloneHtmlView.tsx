import React from 'react';

interface StandaloneHtmlViewProps {
  html: string;
  title: string;
  fullscreen?: boolean;
}

export const StandaloneHtmlView: React.FC<StandaloneHtmlViewProps> = ({
  html,
  title,
  fullscreen = false,
}) => {
  return (
    <iframe
      title={title || 'Custom HTML Page'}
      srcDoc={html}
      sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-downloads allow-popups-to-escape-sandbox"
      allow="microphone; camera; autoplay; clipboard-write; fullscreen"
      className={
        fullscreen
          ? 'fixed inset-0 w-screen h-dvh border-0 bg-white z-40'
          : 'w-full h-[calc(100dvh-65px)] border-0 bg-white block'
      }
    />
  );
};
