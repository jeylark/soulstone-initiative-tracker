type PxLength = `${number}px`;
type EmLength = `${number}em`;
type RemLength = `${number}rem`;
type VwLength = `${number}vw`;
type VhLength = `${number}vh`;
type VminLength = `${number}vmin`;
type VmaxLength = `${number}vmax`;
type PercentLength = `${number}%`;

type CssLength =
	PxLength | EmLength | RemLength | VwLength | VhLength | VminLength | VmaxLength | PercentLength;

export type { CssLength as default };
