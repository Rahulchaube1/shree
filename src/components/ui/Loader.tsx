import { QknowMark } from '../PerplexityLogo';

const Loader = () => {
  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div className="relative flex items-center justify-center">
        <span className="absolute h-10 w-10 rounded-full border-2 border-light-200 dark:border-dark-200 border-t-pplx-teal dark:border-t-pplx-cyan animate-spin" />
        <QknowMark size={20} />
      </div>
    </div>
  );
};

export default Loader;
