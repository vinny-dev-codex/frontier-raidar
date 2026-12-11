export function CardText({ children = "" }: { children?: string }) {
  return <>{children.split(/(\*\*[^*\n]+\*\*)/g).map((part, index) =>
    index % 2 ? <strong key={index}>{part.slice(2, -2)}</strong> : part)}</>;
}
