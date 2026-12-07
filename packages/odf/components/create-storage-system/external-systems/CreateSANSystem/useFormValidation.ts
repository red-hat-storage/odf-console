import * as React from 'react';
import { createUniquenessValidator } from '@odf/core/components/create-storage-system/external-systems/common/useResourceNameValidation';
import { formSettings, useYupValidationResolver } from '@odf/shared';
import { fieldRequirementsTranslations } from '@odf/shared/constants';
import { useCustomTranslation } from '@odf/shared/useCustomTranslationHook';
import {
  useForm,
  Control,
  UseFormHandleSubmit,
  UseFormWatch,
  UseFormGetValues,
  FieldValues,
  FieldErrors,
} from 'react-hook-form';
import * as Yup from 'yup';

const LUN_GROUP_NAME_MAX_LENGTH = 63;
const LUN_GROUP_NAME_MIN_LENGTH = 1;

export type SANSystemFormSchema = Yup.ObjectSchema<{
  lunGroupName: Yup.StringSchema;
  imageRegistryUrl: Yup.StringSchema;
  imageRepositoryName: Yup.StringSchema;
  secretKey: Yup.StringSchema;
  caCertificateSecret: Yup.StringSchema;
  privateKeySecret: Yup.StringSchema;
}>;

export type SANSystemFormData = {
  lunGroupName: string;
  imageRegistryUrl: string;
  imageRepositoryName: string;
  secretKey: string;
  caCertificateSecret: string;
  privateKeySecret: string;
};

export type SANSystemFormValidation = {
  formSchema: SANSystemFormSchema;
  fieldRequirements: {
    lunGroupName: string[];
    imageRegistryUrl: string[];
    imageRepositoryName: string[];
  };
  control: Control<FieldValues>;
  handleSubmit: UseFormHandleSubmit<SANSystemFormData>;
  formState: { isSubmitted: boolean; errors: FieldErrors<SANSystemFormData> };
  watch: UseFormWatch<SANSystemFormData>;
  getValues: UseFormGetValues<SANSystemFormData>;
};

const useSANSystemFormValidation = (
  existingNames?: Set<string>,
  showRegistrySection?: boolean
): SANSystemFormValidation => {
  const { t } = useCustomTranslation();

  const { formSchema, fieldRequirements } = React.useMemo(() => {
    // LUN group name validation - use object for robust mapping
    const lunGroupNameFieldRequirements = {
      maxChars: fieldRequirementsTranslations.maxChars(
        t,
        LUN_GROUP_NAME_MAX_LENGTH
      ),
      minChars: fieldRequirementsTranslations.minChars(
        t,
        LUN_GROUP_NAME_MIN_LENGTH
      ),
      cannotBeEmpty: fieldRequirementsTranslations.cannotBeEmpty(t),
      mustBeUnique: t('Name must be unique'),
      mustBeLowercase: t(
        "Must consist of lower case alphanumeric characters or '-'"
      ),
      startEndAlphanumeric: t(
        'Must start and end with an alphanumeric character'
      ),
    };

    const imageRegistryUrlRequirements = {
      required: t('Image registry URL is required'),
      validUrl: t('Must be a valid URL (e.g. quay.io)'),
    };
    const imageRepositoryNameRequirements = {
      required: t('Image repository name is required'),
    };

    const formSchema = Yup.object({
      lunGroupName: Yup.string()
        .transform((value: string) => (!!value ? value : ''))
        .when([], {
          is: () => true,
          then: (schema) =>
            schema.test(
              'lun-group-name-validation',
              lunGroupNameFieldRequirements.mustBeLowercase,
              function (value) {
                if (!value) return true;
                if (value.length > LUN_GROUP_NAME_MAX_LENGTH)
                  return this.createError({
                    message: lunGroupNameFieldRequirements.maxChars,
                  });
                if (value.length < LUN_GROUP_NAME_MIN_LENGTH)
                  return this.createError({
                    message: lunGroupNameFieldRequirements.minChars,
                  });
                if (!/^[a-z0-9-]+$/.test(value))
                  return this.createError({
                    message: lunGroupNameFieldRequirements.mustBeLowercase,
                  });
                if (!/^[a-z0-9](.*[a-z0-9])?$/.test(value))
                  return this.createError({
                    message: lunGroupNameFieldRequirements.startEndAlphanumeric,
                  });
                const uniquenessValidator =
                  createUniquenessValidator(existingNames);
                if (!uniquenessValidator(value))
                  return this.createError({
                    message: lunGroupNameFieldRequirements.mustBeUnique,
                  });
                return true;
              }
            ),
        }),
      imageRegistryUrl: Yup.string()
        .when([], {
          is: () => !!showRegistrySection,
          then: (schema) =>
            schema
              .required(imageRegistryUrlRequirements.required)
              .matches(
                /^[a-zA-Z0-9][a-zA-Z0-9._-]+(:[0-9]{1,5})?(\/\S*)?$/,
                imageRegistryUrlRequirements.validUrl
              ),
          otherwise: (schema) => schema,
        })
        .transform((value: string) => (!!value ? value : '')),
      imageRepositoryName: Yup.string()
        .when([], {
          is: () => !!showRegistrySection,
          then: (schema) =>
            schema.required(imageRepositoryNameRequirements.required),
          otherwise: (schema) => schema,
        })
        .transform((value: string) => (!!value ? value : '')),
      secretKey: Yup.string()
        .when([], {
          is: () => !!showRegistrySection,
          then: (schema) => schema.required(t('Secret key is required')),
          otherwise: (schema) => schema,
        })
        .transform((value: string) => (!!value ? value : '')),
      caCertificateSecret: Yup.string().transform((value: string) =>
        !!value ? value : ''
      ),
      privateKeySecret: Yup.string().transform((value: string) =>
        !!value ? value : ''
      ),
    });

    return {
      formSchema: formSchema as unknown as SANSystemFormSchema,
      fieldRequirements: {
        lunGroupName: Object.values(lunGroupNameFieldRequirements),
        imageRegistryUrl: [
          imageRegistryUrlRequirements.required,
          imageRegistryUrlRequirements.validUrl,
        ],
        imageRepositoryName: [imageRepositoryNameRequirements.required],
      },
    };
  }, [t, existingNames, showRegistrySection]);

  const resolver = useYupValidationResolver(formSchema) as any;

  const {
    control,
    handleSubmit,
    formState: { isSubmitted, errors },
    watch,
    getValues,
  } = useForm({
    ...formSettings,
    resolver,
    defaultValues: {
      lunGroupName: '',
      imageRegistryUrl: '',
      imageRepositoryName: '',
      secretKey: '',
      caCertificateSecret: '',
      privateKeySecret: '',
    },
  });

  return {
    formSchema,
    fieldRequirements,
    control: control as Control<FieldValues>,
    handleSubmit: handleSubmit as UseFormHandleSubmit<SANSystemFormData>,
    formState: { isSubmitted, errors },
    watch: watch as unknown as UseFormWatch<SANSystemFormData>,
    getValues: getValues as unknown as UseFormGetValues<SANSystemFormData>,
  };
};

export default useSANSystemFormValidation;
