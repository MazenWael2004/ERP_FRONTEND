import Messages from './Messages';

const MobileHeaderItems = () => {
  return (
    <nav className="rounded-none bg-white dark:bg-dark flex-1 px-9 ">
      <div className="xl:hidden block w-full">
        <div className="flex justify-center items-center">
          <Messages />

        </div>
      </div>
    </nav>
  );
};

export default MobileHeaderItems;
