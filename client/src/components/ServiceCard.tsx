import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { FiCheck } from "react-icons/fi";
import Modal from "@/components/Modal";

interface Feature {
  id: string;
  text: string;
}

interface ServiceCardProps {
  id: string;
  title: string;
  description: string;
  features: Feature[];
  image: string;
  srcSet?: string;
  sizes?: string;
  priceTag?: string;
  priority?: boolean;
  modalContent: {
    title: string;
    content: React.ReactNode;
  };
}

const ServiceCard = ({
  id,
  title,
  description,
  features,
  image,
  srcSet,
  sizes,
  priceTag,
  priority = false,
  modalContent,
}: ServiceCardProps) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { t } = useTranslation();

  const openModal = () => setIsModalOpen(true);
  const closeModal = () => setIsModalOpen(false);

  // --- MECHANIZM AUTO-OTWIERANIA MODALA ---
  useEffect(() => {
    const handleInitialHash = () => {
      if (!window.location.hash) return;

      // Usuwamy # i dekodujemy znaki specjalne
      const currentHash = decodeURIComponent(window.location.hash.substring(1));

      if (currentHash === id) {
        // Mały timeout pozwala na stabilizację DOM i i18next
        const timer = setTimeout(() => {
          setIsModalOpen(true);
          const element = document.getElementById(id);
          if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }, 200);
        return () => clearTimeout(timer);
      }
    };

    handleInitialHash();
    window.addEventListener("hashchange", handleInitialHash);
    return () => window.removeEventListener("hashchange", handleInitialHash);
  }, [id]);

  return (
    <>
      <article className="bg-card dark:bg-card rounded-xl shadow-md overflow-hidden h-full flex flex-col border border-border">
        <img
          src={image}
          srcSet={srcSet}
          sizes={
            srcSet
              ? (sizes ??
                "(max-width: 767px) calc(100vw - 2rem), (max-width: 1023px) 46vw, 360px")
              : undefined
          }
          alt={title}
          width="360"
          height="270"
          decoding={priority ? "sync" : "async"}
          loading={priority ? "eager" : "lazy"}
          {...(priority ? ({ fetchpriority: "high" } as React.ImgHTMLAttributes<HTMLImageElement>) : {})}
          className="w-full aspect-[4/3] object-cover"
        />
        <div className="p-6 flex-grow">
          <h3 className="font-heading text-xl font-semibold mb-2 text-card-foreground">
            {title}
          </h3>
          <p className="text-card-foreground/80 dark:text-card-foreground/70 mb-4">
            {description}
          </p>
          <ul className="space-y-2 mb-6 text-card-foreground/80 dark:text-card-foreground/70">
            {features.map((feature) => (
              <li key={feature.id} className="flex items-center">
                <FiCheck className="w-5 h-5 mr-2 text-green-500" />
                {feature.text}
              </li>
            ))}
          </ul>
        </div>

        {priceTag && (
          <div className="px-6 pb-2">
            <div className="p-3 bg-primary/10 dark:bg-primary/90 rounded-lg text-center border border-primary/20 dark:border-white/20">
              <span className="text-sm uppercase tracking-widest text-muted-foreground dark:text-white/80 mr-2 font-semibold leading-none">
                {t("modalContent.price")}:
              </span>
              <span className="text-xl font-bold text-primary dark:text-white leading-none">
                {priceTag}
              </span>
            </div>
          </div>
        )}

        <div className="px-6 pb-6 mt-auto pt-2">
          <button
            onClick={openModal}
            className="w-full inline-flex items-center justify-center font-semibold px-4 py-2 rounded-md transition-colors duration-300
           border-2 border-[hsl(175,60%,30%)] bg-transparent text-[hsl(175,60%,30%)]
           hover:bg-[hsl(175,60%,30%)] hover:text-[hsl(0,0%,98%)]
           dark:border-[hsl(175,60%,75%)] dark:text-[hsl(175,60%,75%)]
           dark:hover:bg-[hsl(175,60%,75%)] dark:hover:text-[hsl(175,30%,15%)]"
            data-service={id}
          >
            {t("services.detailsAndPricing")}
          </button>
        </div>
      </article>

      <Modal
        isOpen={isModalOpen}
        title={modalContent.title}
        onClose={closeModal}
      >
        {modalContent.content}
      </Modal>
    </>
  );
};

export default ServiceCard;
