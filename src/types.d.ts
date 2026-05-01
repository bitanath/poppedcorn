// This file ensures React's JSX namespace is used, not @devvit's Blocks JSX namespace
import React from 'react';

declare global {
  namespace JSX {
    interface Element extends React.ReactElement<any, any> {}
    interface IntrinsicElements {
      [elemName: string]: any;
    }
  }
}
