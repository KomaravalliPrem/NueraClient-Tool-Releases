import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const BackButton = ({ to = "/", className = "" }) => {
  const navigate = useNavigate();

  return (
    <button
      onClick={() => navigate(to)}
      className={`flex items-center text-gray-500 text-sm font-medium hover:text-gray-700 ${className}`}
    >
      <ArrowLeft className="w-4 h-4 mr-2" /> Back
    </button>
  );
};

export default BackButton;
